// What a gamepad did between two frames (docs/design-system-table.md, Gamepad), pure so a test reads every number. The browser's Gamepad API has no button events: pad-loop.ts reads each pad once a frame and
// this turns two readings into presses, releases, moves and a scroll. Only a pad the browser maps as `standard` comes here, so a button's index names it whatever the pad.

export type PadButton = "a" | "b" | "x" | "y" | "lb" | "rb" | "view" | "menu";
export type Direction = "up" | "down" | "left" | "right";
export type PadEvent = { kind: "press"; button: PadButton } | { kind: "release"; button: PadButton } | { kind: "move"; to: Direction };

/** One reading of a pad: which buttons are down, and the two sticks' axes from -1 to 1. */
export type PadReading = { buttons: readonly boolean[]; axes: readonly number[] };

/** What one frame of a pad says: what happened, and how far the right stick scrolls in points. */
export type PadStep = { state: PadState; events: readonly PadEvent[]; scroll: { x: number; y: number } };

export type PadState = {
  // The buttons down at the last reading, or null before the first one.
  down: readonly boolean[] | null;
  // The direction the D-pad or the left stick holds, and when it moves again.
  held: Direction | null;
  nextAt: number;
  at: number;
};

export const PAD_IDLE: PadState = { down: null, held: null, nextAt: 0, at: 0 };

// The places of the `standard` mapping (https://w3c.github.io/gamepad/#remapping). The triggers and the stick clicks do nothing.
const BUTTONS: readonly (readonly [index: number, button: PadButton])[] = [[0, "a"], [1, "b"], [2, "x"], [3, "y"], [4, "lb"], [5, "rb"], [8, "view"], [9, "menu"]];
const DPAD: readonly (readonly [index: number, to: Direction])[] = [[12, "up"], [13, "down"], [14, "left"], [15, "right"]];

/** How far the left stick goes before it holds a direction, and how far back before it lets go: apart, so a stick near the edge does not flicker. */
export const STICK_ON = 0.55;
export const STICK_OFF = 0.35;
/** The right stick's dead zone, and its scroll at full tilt in points a second. */
export const SCROLL_DEAD = 0.2;
export const SCROLL_SPEED = 1400;
/** A held direction moves again after the wait, then at the rate, in ms: a gesture threshold, not motion, so it holds under reduced motion. */
export const REPEAT_WAIT_MS = 420;
export const REPEAT_MS = 110;
// A frame longer than this (a page that was busy) scrolls as this one, so the list never jumps.
const LONGEST_FRAME_MS = 50;

/** The direction the left stick holds: the axis it leans on most, past the dead zone, which is smaller for the direction already held. */
export function stickDirection(x: number, y: number, held: Direction | null): Direction | null {
  const across = Math.abs(x) > Math.abs(y);
  const to: Direction = across ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
  return Math.max(Math.abs(x), Math.abs(y)) >= (to === held ? STICK_OFF : STICK_ON) ? to : null;
}

// The dead zone is taken out of the axis, so the scroll starts slow, and the square makes a small tilt a slow one.
function scrollOf(axis: number, ms: number): number {
  const past = (Math.abs(axis) - SCROLL_DEAD) / (1 - SCROLL_DEAD);
  if (past <= 0) return 0;
  return Math.sign(axis) * past * past * SCROLL_SPEED * (ms / 1000);
}

/**
 * The step from the last reading to this one at `now` ms. The first reading of a pad starts nothing: the browser shows a pad only once a button is down on it, and that press wakes it. A held direction
 * repeats; a held button does not, so nothing is ever sent twice.
 */
export function stepPad(state: PadState, reading: PadReading, now: number): PadStep {
  const { buttons, axes } = reading;
  const pressed = DPAD.find(([index]) => buttons[index] === true)?.[1] ?? null;
  const direction = pressed ?? stickDirection(axes[0] ?? 0, axes[1] ?? 0, state.held);
  const before = state.down;
  if (before === null) return { state: { down: buttons, held: direction, nextAt: Infinity, at: now }, events: [], scroll: { x: 0, y: 0 } };
  const events: PadEvent[] = [];
  for (const [index, button] of BUTTONS) {
    const is = buttons[index] === true;
    if (is !== (before[index] === true)) events.push({ kind: is ? "press" : "release", button });
  }
  let { nextAt } = state;
  if (direction !== null && direction !== state.held) {
    events.push({ kind: "move", to: direction });
    nextAt = now + REPEAT_WAIT_MS;
  } else if (direction !== null && now >= nextAt) {
    events.push({ kind: "move", to: direction });
    nextAt = now + REPEAT_MS;
  }
  const ms = Math.min(LONGEST_FRAME_MS, now - state.at);
  return { state: { down: buttons, held: direction, nextAt, at: now }, events, scroll: { x: scrollOf(axes[2] ?? 0, ms), y: scrollOf(axes[3] ?? 0, ms) } };
}

/** A and B change places with the Swap A and B setting on. */
export function swapped(button: PadButton, swap: boolean): PadButton {
  if (!swap) return button;
  return button === "a" ? "b" : button === "b" ? "a" : button;
}
