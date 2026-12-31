// The end screens' wait for the turn to portrait (use-turning.ts): from the first render only, until the window is portrait or the cap passes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { waitsForTurn } from "./screen-orientation.ts";

// The hooks useTurning reads, for one mounted screen: the state is kept from the first render, and `effect` holds what the last render's effect left.
const screen = vi.hoisted(() => ({ state: null as { value: boolean } | null, effect: null as null | (() => void | (() => void)), width: 844, height: 390, option: "auto" }));
vi.mock("react", () => ({
  useState: (first: boolean) => {
    const state = (screen.state ??= { value: first });
    return [state.value, (next: boolean) => (state.value = next)];
  },
  useEffect: (effect: () => void | (() => void)) => (screen.effect = effect),
}));
vi.mock("react-native", () => ({ Platform: { OS: "android", Version: 35 }, useWindowDimensions: () => ({ width: screen.width, height: screen.height }) }));
vi.mock("zustand", () => ({ useStore: () => screen.option }));
vi.mock("../table-settings.ts", () => ({ tableSettings: {} }));
vi.mock("../use-size-class.ts", () => ({ useIsTablet: () => false }));

const { useTurning, TURN_CAP_MS } = await import("./use-turning.ts");

const PHONE = { os: "android", version: 35, option: "auto", tablet: false, width: 844, height: 390 } as const;

describe("whether a screen waits for the turn", () => {
  it("waits on a phone's app that is held in portrait and still wider than tall", () => {
    expect(waitsForTurn(PHONE)).toBe(true);
    expect(waitsForTurn({ ...PHONE, os: "ios" })).toBe(true);
    expect(waitsForTurn({ ...PHONE, option: "portrait" })).toBe(true);
    expect(waitsForTurn({ ...PHONE, option: "portrait", tablet: true })).toBe(true);
  });

  it("does not wait once the window is portrait, or square", () => {
    expect(waitsForTurn({ ...PHONE, width: 390, height: 844 })).toBe(false);
    expect(waitsForTurn({ ...PHONE, width: 700, height: 700 })).toBe(false);
  });

  it("never waits on the web or the desktop", () => {
    expect(waitsForTurn({ ...PHONE, os: "web" })).toBe(false);
  });

  it("never waits where the screen turns freely or stays in landscape", () => {
    expect(waitsForTurn({ ...PHONE, tablet: true })).toBe(false);
    expect(waitsForTurn({ ...PHONE, option: "landscape" })).toBe(false);
  });

  it("never waits where Android ignores the app's choice", () => {
    expect(waitsForTurn({ ...PHONE, version: 36, option: "portrait", tablet: true })).toBe(false);
  });
});

describe("useTurning", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(screen, { state: null, effect: null, width: 844, height: 390, option: "auto" });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("ends as the window turns, and does not start again", () => {
    expect(useTurning()).toBe(true);
    Object.assign(screen, { width: 390, height: 844 });
    expect(useTurning()).toBe(false);
    Object.assign(screen, { width: 844, height: 390 });
    expect(useTurning()).toBe(false);
  });

  it("does not start on a screen that opened in portrait", () => {
    Object.assign(screen, { width: 390, height: 844 });
    expect(useTurning()).toBe(false);
    Object.assign(screen, { width: 844, height: 390 });
    expect(useTurning()).toBe(false);
  });

  it("ends at the cap on a window that never turns", () => {
    useTurning();
    screen.effect?.();
    vi.advanceTimersByTime(TURN_CAP_MS - 1);
    expect(useTurning()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(useTurning()).toBe(false);
  });

  it("cancels the timer as the screen goes", () => {
    useTurning();
    const gone = screen.effect?.();
    expect(vi.getTimerCount()).toBe(1);
    if (gone) gone();
    expect(vi.getTimerCount()).toBe(0);
  });
});
