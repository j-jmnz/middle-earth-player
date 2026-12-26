// The rail in a short window (rail-fit.ts): every tab, News and Settings fit the height, and a target stays 44 pt.
import { describe, expect, it } from "vitest";

import { compactItemHeight } from "./rail-fit.ts";

describe("compactItemHeight", () => {
  it("fits seven items in the smallest desktop window, 390 high", () => {
    const each = compactItemHeight(390, 1, 7);
    expect(each).toBeGreaterThanOrEqual(44);
    expect(each * 7 + 16).toBeLessThanOrEqual(390);
  });

  it("never takes more than the full rail's 72 pt times the scale, nor less than 44", () => {
    expect(compactItemHeight(479, 1, 7)).toBeLessThanOrEqual(72);
    expect(compactItemHeight(1000, 1.15, 7)).toBe(72 * 1.15);
    expect(compactItemHeight(200, 1, 7)).toBe(44);
  });
});
