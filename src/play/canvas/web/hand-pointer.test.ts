// The mouse's hand decisions (hand-pointer.ts): the move's act, the grace, which press holds the hover, the lift across a change of cards and the cursor.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createGrace, cursorFor, GRACE_MS, holdsHover, hoverAct, liftAfter } from "./hand-pointer.ts";

describe("hoverAct", () => {
  it("raises the hand for a pointer on it, open or not", () => {
    expect(hoverAct({ onCanvas: true, next: 2, open: false, instant: false })).toBe("raise");
    expect(hoverAct({ onCanvas: true, next: 0, open: true, instant: true })).toBe("raise");
  });

  it("gives an open hand a grace when the pointer slips outside it, and none under reduced motion", () => {
    expect(hoverAct({ onCanvas: true, next: -1, open: true, instant: false })).toBe("grace");
    expect(hoverAct({ onCanvas: true, next: -1, open: true, instant: true })).toBe("close");
  });

  it("closes at once when the canvas is not what the pointer is over (a sheet, the command column)", () => {
    expect(hoverAct({ onCanvas: false, next: -1, open: true, instant: false })).toBe("close");
  });

  it("does nothing to a hand that is down", () => {
    expect(hoverAct({ onCanvas: true, next: -1, open: false, instant: false })).toBe("idle");
    expect(hoverAct({ onCanvas: false, next: -1, open: false, instant: false })).toBe("idle");
  });
});

describe("the grace", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("closes after the grace outside the hand", () => {
    const grace = createGrace(GRACE_MS);
    const close = vi.fn();
    grace.start(close);
    vi.advanceTimersByTime(GRACE_MS - 1);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("is cancelled when the pointer comes back, and a later slip waits the whole grace again", () => {
    const grace = createGrace(GRACE_MS);
    const close = vi.fn();
    grace.start(close);
    vi.advanceTimersByTime(GRACE_MS - 10);
    grace.cancel();
    vi.advanceTimersByTime(100);
    expect(close).not.toHaveBeenCalled();
    grace.start(close);
    vi.advanceTimersByTime(GRACE_MS - 1);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("is not pushed back by each move outside the hand", () => {
    const grace = createGrace(GRACE_MS);
    const close = vi.fn();
    for (let i = 0; i < 10; i += 1) {
      grace.start(close);
      vi.advanceTimersByTime(GRACE_MS / 10);
    }
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("holdsHover", () => {
  it("holds nothing for a click on a risen card, so the hand stays risen", () => {
    expect(holdsHover({ card: 3, open: true, onHand: true })).toBe(false);
  });

  it("holds the hover down after a press on the resting hand, or on an open hand but off its cards", () => {
    expect(holdsHover({ card: -1, open: false, onHand: true })).toBe(true);
    expect(holdsHover({ card: -1, open: true, onHand: false })).toBe(true);
  });

  it("holds nothing for a press away from the hand", () => {
    expect(holdsHover({ card: -1, open: false, onHand: false })).toBe(false);
  });
});

describe("liftAfter", () => {
  it("keeps the lift on the same card when the hand's cards change", () => {
    expect(liftAfter(["a", "b", "c", "d"], 2, ["a", "c", "d"])).toBe(1);
    expect(liftAfter(["a", "b", "c"], 1, ["x", "a", "b", "c"])).toBe(2);
    expect(liftAfter(["a", "b", "c"], 1, ["a", "b", "c"])).toBe(1);
  });

  it("goes to the nearest place when the lifted card left the hand (a card played)", () => {
    expect(liftAfter(["a", "b", "c"], 1, ["a", "c"])).toBe(1);
    expect(liftAfter(["a", "b", "c"], 2, ["a", "b"])).toBe(1);
  });

  it("lifts nothing when nothing was lifted or the hand is empty", () => {
    expect(liftAfter(["a", "b"], -1, ["a", "b"])).toBe(-1);
    expect(liftAfter(["a"], 0, [])).toBe(-1);
  });
});

describe("cursorFor", () => {
  it("is a pointer over what a click acts on, grabbing in a drag, else the default", () => {
    expect(cursorFor(true, false)).toBe("pointer");
    expect(cursorFor(false, false)).toBe("default");
    expect(cursorFor(true, true)).toBe("grabbing");
    expect(cursorFor(false, true)).toBe("grabbing");
  });
});
