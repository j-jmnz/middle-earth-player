import { describe, expect, it } from "vitest";

import { commandWidth } from "./command.ts";

describe("command column width", () => {
  it("is 30% of the screen between 210 and 280 pt at Medium", () => {
    expect(commandWidth(844)).toBe(253);
    expect(commandWidth(600)).toBe(210);
    expect(commandWidth(1200)).toBe(280);
  });

  it("works in logical points and draws at the scale", () => {
    // 844 pt at 1.15 is 734 logical points: 30% is 220, drawn at 1.15.
    expect(commandWidth(844, 1.15)).toBe(Math.round(((844 / 1.15) * 0.3) * 1.15));
    expect(commandWidth(1200, 1.15)).toBe(Math.round(280 * 1.15));
    expect(commandWidth(500, 0.875)).toBe(Math.round(210 * 0.875));
    // The share of the screen is the same until a bound is met.
    expect(commandWidth(800, 0.875)).toBe(commandWidth(800, 1));
  });

  it("is 28% of a small phone's screen", () => {
    expect(commandWidth(568, 0.875, true)).toBe(159);
    expect(commandWidth(667, 0.875, true)).toBe(187);
    expect(commandWidth(1200, 0.875, true)).toBe(245);
    // A larger UI scale has larger words, so the column keeps their room.
    expect(commandWidth(568, 1, true)).toBe(182);
    expect(commandWidth(667, 1.3, true)).toBe(237);
  });
});
