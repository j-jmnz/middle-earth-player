import { describe, expect, it } from "vitest";

import { menuPlace } from "./menu-place";

const frame = { width: 800, height: 400 };

describe("where the card menu stands", () => {
  it("is right of the card, level with its top", () => {
    expect(menuPlace({ x: 100, y: 50, w: 50, h: 70 }, frame, 236, 150)).toEqual({ left: 160, top: 50, origin: "left top" });
  });
  it("flips to the left of a card near the right edge", () => {
    expect(menuPlace({ x: 700, y: 50, w: 50, h: 70 }, frame, 236, 150)).toEqual({ left: 454, top: 50, origin: "right top" });
  });
  it("stays inside the frame at the foot", () => {
    expect(menuPlace({ x: 100, y: 380, w: 50, h: 70 }, frame, 236, 150).top).toBe(250);
  });
});
