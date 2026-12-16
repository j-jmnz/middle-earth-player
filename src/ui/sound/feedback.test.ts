// The cue for a decision that came to the player (Settings, Online play): the tick and the notice sound, each only where its own switch is on.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { decisionFeedback } from "./feedback.ts";

const calls = vi.hoisted(() => ({ ticks: 0, sounds: [] as string[] }));
vi.mock("../haptics.ts", () => ({ tickRefused: () => undefined, tickDecision: () => void (calls.ticks += 1) }));
vi.mock("./sound.ts", () => ({ playSound: (slot: string) => void calls.sounds.push(slot) }));

beforeEach(() => {
  calls.ticks = 0;
  calls.sounds = [];
});

describe("decisionFeedback", () => {
  it("gives one tick and one notice sound when both switches are on", () => {
    decisionFeedback({ sound: true, haptic: true });
    expect(calls).toEqual({ ticks: 1, sounds: ["ui.notice"] });
  });

  it("gives only what is switched on", () => {
    decisionFeedback({ sound: false, haptic: true });
    expect(calls).toEqual({ ticks: 1, sounds: [] });
    decisionFeedback({ sound: true, haptic: false });
    expect(calls).toEqual({ ticks: 1, sounds: ["ui.notice"] });
    decisionFeedback({ sound: false, haptic: false });
    expect(calls).toEqual({ ticks: 1, sounds: ["ui.notice"] });
  });
});
