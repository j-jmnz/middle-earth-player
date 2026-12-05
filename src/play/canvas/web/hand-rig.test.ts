// The grace timer and the cursor the mouse's hover holds (hand-rig.ts): the grace waits and cancels, the cursor follows the pointer and a drag, and `dispose` clears
// both when the table goes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createGrace, createRig, cursorFor } from "./hand-rig.ts";
import { GRACE_MS } from "./hand-pointer.ts";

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

describe("cursorFor", () => {
  it("is a pointer over a card or pile of the table, grabbing in a drag, else the default", () => {
    expect(cursorFor(true, false)).toBe("pointer");
    expect(cursorFor(false, false)).toBe("default");
    expect(cursorFor(true, true)).toBe("grabbing");
    expect(cursorFor(false, true)).toBe("grabbing");
  });
});

describe("the rig", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("paints the cursor on the canvas element, and a drop paints it back from grabbing", () => {
    const rig = createRig(GRACE_MS);
    const canvas = { style: { cursor: "" } };
    rig.paint(canvas, true, false);
    expect(canvas.style.cursor).toBe("pointer");
    rig.paint(canvas, true, true);
    expect(canvas.style.cursor).toBe("grabbing");
    rig.paint(canvas, false, false);
    expect(canvas.style.cursor).toBe("default");
  });

  it("clears the waiting grace timer and gives the cursor back to the browser when it is disposed", () => {
    const rig = createRig(GRACE_MS);
    const canvas = { style: { cursor: "" } };
    const close = vi.fn();
    rig.paint(canvas, true, false);
    rig.grace.start(close);
    expect(vi.getTimerCount()).toBe(1);
    rig.dispose();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(close).not.toHaveBeenCalled();
    expect(canvas.style.cursor).toBe("");
  });

  it("works again after a dispose, as a hidden table that shows again", () => {
    const rig = createRig(GRACE_MS);
    const canvas = { style: { cursor: "" } };
    rig.dispose();
    rig.paint(canvas, true, false);
    const close = vi.fn();
    rig.grace.start(close);
    vi.advanceTimersByTime(GRACE_MS);
    expect(close).toHaveBeenCalledTimes(1);
    expect(canvas.style.cursor).toBe("pointer");
  });
});
