// The Mordor stage's bed of embers (spotlight/bed.ts; docs/design-system-table.md, Spotlight).
import { describe, expect, it } from "vitest";

import { BED, bedEmbers, usesEmbers } from "./bed.ts";

describe("the Mordor stage", () => {
  it("draws the even night and the bed of embers on Mordor only", () => {
    expect(usesEmbers("mordor")).toBe(true);
    expect(usesEmbers("dark")).toBe(false);
    expect(usesEmbers("light")).toBe(false);
  });

  it("starts the embers in a band along the cards' feet", () => {
    const at = { left: 200, right: 640, feet: 300, cardH: 234 };
    const list = bedEmbers(at, 844, 390, [[255, 160, 60]]);
    expect(list).toHaveLength(BED.count);
    for (const ember of list) {
      expect(ember.x * 844).toBeGreaterThanOrEqual(at.left);
      expect(ember.x * 844).toBeLessThanOrEqual(at.right);
      expect(Math.abs(ember.y * 390 - at.feet)).toBeLessThanOrEqual(0.11 * at.cardH);
    }
  });
});
