// A gamepad's presses, releases, held directions and scroll between two readings (pad-state.ts).
import { describe, expect, it } from "vitest";

import { PAD_IDLE, REPEAT_MS, REPEAT_WAIT_MS, SCROLL_SPEED, STICK_OFF, STICK_ON, stepPad, stickDirection, swapped, type PadState } from "./pad-state.ts";

const reading = (down: readonly number[] = [], axes: readonly number[] = [0, 0, 0, 0]) => ({ buttons: Array.from({ length: 17 }, (_, index) => down.includes(index)), axes });
// A pad read once with nothing down, so the next reading counts.
const awake: PadState = stepPad(PAD_IDLE, reading(), 0).state;

describe("stepPad", () => {
  it("starts nothing on the first reading, whose press woke the pad", () => {
    const first = stepPad(PAD_IDLE, reading([0, 13]), 0);
    expect(first.events).toEqual([]);
    // Held on, neither repeats.
    expect(stepPad(first.state, reading([0, 13]), 5000).events).toEqual([]);
  });

  it("says a button went down once and came up once", () => {
    const down = stepPad(awake, reading([0]), 16);
    expect(down.events).toEqual([{ kind: "press", button: "a" }]);
    const held = stepPad(down.state, reading([0]), 5000);
    expect(held.events).toEqual([]);
    expect(stepPad(held.state, reading(), 5016).events).toEqual([{ kind: "release", button: "a" }]);
  });

  it("ignores the triggers and the stick clicks", () => {
    expect(stepPad(awake, reading([6, 7, 10, 11, 16]), 16).events).toEqual([]);
  });

  it("repeats a held direction after the wait, at the rate", () => {
    let step = stepPad(awake, reading([15]), 100);
    expect(step.events).toEqual([{ kind: "move", to: "right" }]);
    step = stepPad(step.state, reading([15]), 100 + REPEAT_WAIT_MS - 1);
    expect(step.events).toEqual([]);
    step = stepPad(step.state, reading([15]), 100 + REPEAT_WAIT_MS);
    expect(step.events).toHaveLength(1);
    step = stepPad(step.state, reading([15]), 100 + REPEAT_WAIT_MS + REPEAT_MS - 1);
    expect(step.events).toEqual([]);
    step = stepPad(step.state, reading([15]), 100 + REPEAT_WAIT_MS + REPEAT_MS);
    expect(step.events).toHaveLength(1);
  });

  it("scrolls by the right stick's tilt, not in its dead zone and not past a long frame", () => {
    expect(stepPad(awake, reading([], [0, 0, 0.15, -0.15]), 16).scroll).toEqual({ x: 0, y: 0 });
    expect(stepPad(awake, reading([], [0, 0, 0, 1]), 10).scroll.y).toBeCloseTo(SCROLL_SPEED / 100);
    expect(stepPad(awake, reading([], [0, 0, 0, -1]), 5000).scroll.y).toBeCloseTo(-SCROLL_SPEED / 20);
  });
});

describe("stickDirection", () => {
  it("takes the axis it leans on most, and lets go later than it takes", () => {
    expect(stickDirection(0.9, 0.5, null)).toBe("right");
    expect(stickDirection(-0.2, -0.9, null)).toBe("up");
    const between = (STICK_ON + STICK_OFF) / 2;
    expect(stickDirection(0, between, null)).toBeNull();
    expect(stickDirection(0, between, "down")).toBe("down");
    expect(stickDirection(0, STICK_OFF - 0.01, "down")).toBeNull();
  });
});

describe("swapped", () => {
  it("changes A and B only", () => {
    expect([swapped("a", true), swapped("b", true), swapped("x", true), swapped("a", false)]).toEqual(["b", "a", "x", "a"]);
  });
});
