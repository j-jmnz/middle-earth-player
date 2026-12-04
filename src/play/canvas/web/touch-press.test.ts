// The touch check of the table's right click (touch-press.ts): a finger's long press never acts as a right click; a mouse's or a pen's does.
import { describe, expect, it } from "vitest";

import { menuByTouch } from "./touch-press.ts";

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
