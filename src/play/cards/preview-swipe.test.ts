import { describe, expect, it } from "vitest";

import { clampStep, previewSwipe, swipedUp, swipeStep } from "./preview-swipe.ts";

describe("swipeStep", () => {
  it("steps to the next card on a swipe to the left and back on a swipe to the right", () => {
    expect(swipeStep(0, 3, -60, 0, 1)).toBe(1);
    expect(swipeStep(2, 3, 60, 0, 1)).toBe(1);
  });

  it("counts a flick that falls short of the distance", () => {
    expect(swipeStep(0, 3, -10, -900, 1)).toBe(1);
  });

  it("stays put when the swipe falls short", () => {
    expect(swipeStep(1, 3, -20, -100, 1)).toBe(1);
    // At a larger UI scale the distance grows with it.
    expect(swipeStep(1, 3, -60, 0, 1.5)).toBe(1);
  });

  it("never steps past either end, and does nothing with one card", () => {
    expect(swipeStep(2, 3, -80, 0, 1)).toBe(2);
    expect(swipeStep(0, 3, 80, 0, 1)).toBe(0);
    expect(swipeStep(0, 1, -80, 0, 1)).toBe(0);
  });
});

describe("clampStep", () => {
  it("moves by one and stops at either end", () => {
    expect(clampStep(1, 3, 1)).toBe(2);
    expect(clampStep(2, 3, 1)).toBe(2);
    expect(clampStep(0, 3, -1)).toBe(0);
  });
});

describe("swipedUp", () => {
  it("counts a clear swipe or a flick upward", () => {
    expect(swipedUp(0, -60, 0, 1)).toBe(true);
    expect(swipedUp(10, -20, -900, 1)).toBe(true);
  });

  it("takes no short, sideways or downward move", () => {
    expect(swipedUp(0, -30, -100, 1)).toBe(false);
    expect(swipedUp(80, -60, -900, 1)).toBe(false);
    expect(swipedUp(0, 60, 900, 1)).toBe(false);
    // At a larger UI scale the distance grows with it.
    expect(swipedUp(0, -60, 0, 1.5)).toBe(false);
  });
});

describe("previewSwipe", () => {
  const offers = { at: 2, count: 7, play: true, scrolls: false };
  const end = (dx: number, dy: number) => ({ dx, dy, vx: 0, vy: 0 });

  it("steps left and right, plays on a swipe up, and does nothing when the move is short", () => {
    expect(previewSwipe(end(-90, 4), offers, 1)).toEqual({ kind: "step", by: 1 });
    expect(previewSwipe(end(90, 0), offers, 1)).toEqual({ kind: "step", by: -1 });
    expect(previewSwipe(end(0, -120), offers, 1)).toEqual({ kind: "play" });
    expect(previewSwipe(end(0, -15), offers, 1)).toBeNull();
    expect(previewSwipe(end(0, 120), offers, 1)).toBeNull();
    expect(previewSwipe({ dx: 0, dy: -20, vx: 0, vy: -700 }, offers, 1)).toEqual({ kind: "play" });
  });

  it("does not play when no play is offered or the words scroll, and does not pass an end", () => {
    expect(previewSwipe(end(0, -120), { ...offers, play: false }, 1)).toBeNull();
    expect(previewSwipe(end(0, -120), { ...offers, scrolls: true }, 1)).toBeNull();
    expect(previewSwipe(end(-90, 0), { ...offers, at: 6 }, 1)).toBeNull();
  });
});
