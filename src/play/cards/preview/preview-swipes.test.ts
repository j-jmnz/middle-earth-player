// The card preview's two gestures (preview-swipes.ts): which of them is on, and what a release does. The gesture library is a stand-in that keeps what
// each pan was set to, so a test reads it and ends a swipe by hand.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cardSwipes, type CardSwipes } from "./preview-swipes.ts";

const calls = vi.hoisted(() => ({ ticks: 0 }));
vi.mock("../../../ui/haptics.ts", () => ({ tickRefused: () => void (calls.ticks += 1) }));
vi.mock("react-native-gesture-handler", () => {
  const pan = () => {
    const set: Record<string, unknown> = {};
    const chain: unknown = new Proxy(set, { get: (target, key: string) => (key === "set" ? target : (value: unknown) => ((target[key] = value), chain)) });
    return chain;
  };
  return { Gesture: { Pan: pan, Race: (...gestures: unknown[]) => gestures } };
});

type Stub = { set: { enabled: boolean; onEnd: (event: object, success: boolean) => void } };

const steps: number[] = [];
let plays = 0;
const card = (over: Partial<CardSwipes> = {}): CardSwipes => ({ s: 1, at: 2, count: 7, hand: true, scrolls: false, onStep: (by) => steps.push(by), onPlay: () => void (plays += 1), ...over });
const pans = (over: Partial<CardSwipes> = {}) => cardSwipes(card(over)) as unknown as [Stub, Stub];
const swipe = (pan: Stub, dx: number, dy: number) => pan.set.onEnd({ translationX: dx, translationY: dy, velocityX: 0, velocityY: 0 }, true);

beforeEach(() => {
  steps.length = 0;
  plays = 0;
  calls.ticks = 0;
});

describe("the large card's swipes", () => {
  it("stay on for a hand card that has nothing to do, so a swipe is never a tap that closes the view", () => {
    const [across, up] = pans({ count: 1, at: 0, onPlay: null });
    expect([across.set.enabled, up.set.enabled]).toEqual([true, true]);
    swipe(across, -90, 0);
    swipe(up, 0, -120);
    expect([steps, plays, calls.ticks]).toEqual([[], 0, 2]);
  });

  it("step and play", () => {
    const [across, up] = pans();
    swipe(across, -90, 0);
    swipe(up, 0, -120);
    expect([steps, plays, calls.ticks]).toEqual([[1], 1, 0]);
  });

  it("leave the upward move to words that scroll", () => {
    expect(pans({ scrolls: true })[1].set.enabled).toBe(false);
  });

  it("are as before on a preview that is not a hand card", () => {
    const [across, up] = pans({ hand: false, onPlay: null, count: 1, at: 0 });
    expect([across.set.enabled, up.set.enabled]).toEqual([false, false]);
    const [many] = pans({ hand: false, onPlay: null });
    swipe(many, -60, -61);
    expect([steps, calls.ticks]).toEqual([[1], 0]);
  });
});
