// Where a direction goes from a rectangle (nearest.ts), on layouts like the app's.
import { describe, expect, it } from "vitest";

import { nearest } from "./nearest.ts";

const box = (x: number, y: number, w = 100, h = 44) => ({ x, y, w, h });

describe("nearest", () => {
  // A list of three rows with a switch at the right of the second.
  const rows = [box(0, 0, 600), box(0, 60, 500), box(520, 60, 60), box(0, 120, 600)];

  it("walks a list row by row and stops at its ends", () => {
    expect(nearest(rows[0]!, rows, "down")).toBe(1);
    expect(nearest(rows[1]!, rows, "down")).toBe(3);
    expect(nearest(rows[3]!, rows, "down")).toBe(-1);
    expect(nearest(rows[0]!, rows, "up")).toBe(-1);
  });

  it("goes to what stands beside it", () => {
    expect(nearest(rows[1]!, rows, "right")).toBe(2);
    expect(nearest(rows[2]!, rows, "left")).toBe(1);
  });

  it("prefers what is in line to what is closer but off to the side", () => {
    expect(nearest(box(300, 300), [box(420, 200), box(560, 300)], "right")).toBe(1);
  });

  it("reaches a wide control under a narrow one", () => {
    // A dock's answer over the full-width primary.
    expect(nearest(box(20, 0, 80), [box(0, 60, 400)], "down")).toBe(0);
  });

  it("leaves out what stands beside it", () => {
    // A tile on the window's bottom edge, and Settings at the foot of the rail.
    expect(nearest(box(164, 530, 339, 270), [box(0, 710, 88, 72)], "down")).toBe(-1);
    // The search field that floats over the first row's top edge, a little wider than the row.
    expect(nearest(box(56, 60, 190, 50), [box(56, 20, 200, 44), box(280, 80, 160, 90)], "right")).toBe(1);
  });

  it("goes along cards that overlap", () => {
    expect(nearest(box(0, 0, 60, 84), [box(20, 0, 60, 84), box(40, 0, 60, 84)], "right")).toBe(0);
  });

  it("takes a control inside the one it is on", () => {
    expect(nearest(box(0, 0, 300, 200), [box(220, 80, 60, 40)], "right")).toBe(0);
  });
});
