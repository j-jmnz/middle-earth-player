// The touch checks of the table's mouse (touch-press.ts): a finger's long press never acts as a right click, and a finger's move, or the mouse move Windows sends
// at a finger's point, never opens the hover; a mouse's or a pen's do.
import { describe, expect, it } from "vitest";

import { menuByTouch, moveByTouch, touchMarkAfter, type TouchMark } from "./touch-press.ts";

const menu = (fields: object) => fields as MouseEvent;

describe("menuByTouch", () => {
  it("reads the event's own pointer type first", () => {
    expect(menuByTouch(menu({ pointerType: "touch" }), "mouse")).toBe(true);
    expect(menuByTouch(menu({ pointerType: "mouse" }), "touch")).toBe(false);
    expect(menuByTouch(menu({ pointerType: "pen" }), "touch")).toBe(false);
  });

  it("reads Chromium's source capabilities when the event has no pointer type", () => {
    expect(menuByTouch(menu({ pointerType: "", sourceCapabilities: { firesTouchEvents: true } }), "mouse")).toBe(true);
  });

  it("falls back to the last press's type", () => {
    expect(menuByTouch(menu({}), "touch")).toBe(true);
    expect(menuByTouch(menu({ sourceCapabilities: null }), "mouse")).toBe(false);
    expect(menuByTouch(menu({}), "")).toBe(false);
  });
});

const ev = (type: string, pointerType: string, clientX: number, clientY: number, fields: object = {}) => ({ type, pointerType, clientX, clientY, ...fields });

// The events of a finger that presses at (100, 600), drags up and comes back to lift at (100, 600), as Chromium sends them.
function fingerDrag(): TouchMark {
  let mark: TouchMark = null;
  for (const event of [ev("pointerdown", "touch", 100, 600), ev("pointermove", "touch", 100, 400), ev("pointermove", "touch", 100, 600), ev("pointerup", "touch", 100, 600)])
    mark = touchMarkAfter(event, mark);
  return mark;
}

describe("moveByTouch", () => {
  it("leaves the mouse move Windows sends at a lifted finger's point to the finger", () => {
    const mark = fingerDrag();
    expect(mark).toEqual({ x: 100, y: 600, down: false });
    expect(moveByTouch(ev("pointermove", "mouse", 100, 600), mark)).toBe(true);
    expect(moveByTouch(ev("pointermove", "mouse", 104, 603), mark)).toBe(true);
  });

  it("leaves every mouse move to a finger while it is down", () => {
    const mark = touchMarkAfter(ev("pointerdown", "touch", 100, 600), null);
    expect(moveByTouch(ev("pointermove", "mouse", 300, 200), mark)).toBe(true);
  });

  it("reads a touch's own move and Chromium's source capabilities", () => {
    expect(moveByTouch(ev("pointermove", "touch", 0, 0), null)).toBe(true);
    expect(moveByTouch(ev("pointermove", "mouse", 0, 0, { sourceCapabilities: { firesTouchEvents: true } }), null)).toBe(true);
  });

  it("gives the hover a mouse or pen move with no finger, or away from the finger's point", () => {
    expect(moveByTouch(ev("pointermove", "mouse", 100, 600), null)).toBe(false);
    expect(moveByTouch(ev("pointermove", "pen", 100, 600), null)).toBe(false);
    expect(moveByTouch(ev("pointermove", "mouse", 140, 600), fingerDrag())).toBe(false);
  });
});

describe("touchMarkAfter", () => {
  it("clears the mark once the mouse moves away from a lifted finger's point, and keeps it near it", () => {
    const mark = fingerDrag();
    expect(touchMarkAfter(ev("pointermove", "mouse", 102, 600), mark)).toBe(mark);
    expect(touchMarkAfter(ev("pointermove", "mouse", 140, 600), mark)).toBeNull();
  });

  it("clears a mark left down by a mouse press away from the finger's point", () => {
    const mark = touchMarkAfter(ev("pointerdown", "touch", 100, 600), null);
    expect(touchMarkAfter(ev("pointerdown", "mouse", 300, 200), mark)).toBeNull();
    expect(touchMarkAfter(ev("pointerdown", "mouse", 100, 600), mark)).toBe(mark);
  });
});
