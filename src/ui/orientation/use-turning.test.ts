// The end screens' wait for the turn to portrait (use-turning.ts): from the first render only, until the window is portrait or the cap passes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { waitsForTurn } from "./screen-orientation.ts";

// The hooks useTurning reads, for one mounted screen: the state is kept from the first render, and `effect` holds what the last render's effect left.
const screen = vi.hoisted(() => ({ state: null as { value: boolean } | null, effect: null as null | (() => void | (() => void)), width: 844, height: 390, whole: { width: 844, height: 390 }, option: "auto" }));
vi.mock("react", () => ({
  useState: (first: boolean) => {
    const state = (screen.state ??= { value: first });
    return [state.value, (next: boolean) => (state.value = next)];
  },
  useEffect: (effect: () => void | (() => void)) => (screen.effect = effect),
}));
vi.mock("react-native", () => {
  const size = () => ({ width: screen.width, height: screen.height });
  return { Platform: { OS: "android", Version: 35 }, useWindowDimensions: size, Dimensions: { get: (name: string) => (name === "screen" ? screen.whole : size()) } };
});
vi.mock("zustand", () => ({ useStore: () => screen.option }));
vi.mock("../table-settings.ts", () => ({ tableSettings: {} }));
vi.mock("../use-size-class.ts", () => ({ useIsTablet: () => false }));

const { useTurning, FULL_WINDOW_CAP_MS, PART_WINDOW_CAP_MS } = await import("./use-turning.ts");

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
    Object.assign(screen, { state: null, effect: null, width: 844, height: 390, whole: { width: 844, height: 390 }, option: "auto" });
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

  // The recording of a slow Android phone (2026-12): the page drew, and the window read as portrait 2.1 s later.
  it("waits out a phone that tells of the turn 2.1 s after the first draw, and draws the content once", () => {
    const drawn: string[] = [];
    const useDraw = () => {
      if (!useTurning()) drawn.push(`${screen.width}x${screen.height}`);
    };
    useDraw();
    screen.effect?.();
    vi.advanceTimersByTime(2100);
    useDraw();
    Object.assign(screen, { width: 390, height: 844, whole: { width: 390, height: 844 } });
    useDraw();
    // One drawing of the content is one title and one sting (outcome-sting.ts plays as the title first shows).
    expect(drawn).toEqual(["390x844"]);
  });

  const useCappedWait = (cap: number) => {
    useTurning();
    screen.effect?.();
    vi.advanceTimersByTime(cap - 1);
    expect(useTurning()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(useTurning()).toBe(false);
  };

  it("gives up on a full window that never turns, so the buttons come", () => {
    useCappedWait(FULL_WINDOW_CAP_MS);
  });

  it("counts a window without its system bars as full, and a screen size still the other way up", () => {
    Object.assign(screen, { width: 796, height: 366, whole: { width: 390, height: 844 } });
    useCappedWait(FULL_WINDOW_CAP_MS);
  });

  it.each([
    ["side by side", 422, 390],
    ["a narrow side by side", 380, 390],
    ["one above the other", 844, 195],
    ["a floating window", 600, 300],
  ])("waits only briefly in a split screen: %s", (_name, width, height) => {
    Object.assign(screen, { width, height });
    // A narrow half is already taller than wide, and does not wait at all.
    if (width <= height) expect(useTurning()).toBe(false);
    else useCappedWait(PART_WINDOW_CAP_MS);
  });

  it("cancels the timer as the screen goes", () => {
    useTurning();
    const gone = screen.effect?.();
    expect(vi.getTimerCount()).toBe(1);
    if (gone) gone();
    expect(vi.getTimerCount()).toBe(0);
  });
});
