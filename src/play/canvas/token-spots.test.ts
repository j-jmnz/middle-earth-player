// Where a resource count stands beside its token's sphere glyph (token-spots.ts, glyphCountX).
import { describe, expect, it } from "vitest";

import { glyphCountX, tokenSpot, TOKEN } from "./token-spots.ts";
import { resourceMark } from "./table-canvas-views.ts";

describe("glyphCountX", () => {
  const { cx } = tokenSpot({ x: 0, y: 0, w: 60, h: 84 }, "resources");

  it("moves a one-digit count right of the glyph", () => {
    expect(glyphCountX(cx, 7, 3, 5)).toBe(cx + 4);
  });

  it("keeps a two-digit count inside the token's own room, which the foot pills keep clear", () => {
    const x = glyphCountX(cx, 15, 4.5, 5);
    expect(x + 15 / 2 + 4.5 / 2).toBeLessThanOrEqual(TOKEN + 1);
  });

  it("scales with the UI scale", () => {
    const big = tokenSpot({ x: 0, y: 0, w: 90, h: 126 }, "resources", 1.5);
    expect(glyphCountX(big.cx, 15 * 1.5, 3 * 1.5, 5, 1.5) + (15 * 1.5) / 2 + (3 * 1.5) / 2).toBeCloseTo((TOKEN + 1) * 1.5);
  });
});

describe("resourceMark", () => {
  it("gives a sphere's glyph and ring colour, and no ring for neutral", () => {
    expect(resourceMark("tactics")).toEqual({ ring: expect.any(String), glyph: "tactics" });
    expect(resourceMark("neutral")).toEqual({ ring: null, glyph: "neutral" });
  });

  it("is null for a card with no sphere, so a location's time counters keep the plain token", () => {
    expect(resourceMark(null)).toBeNull();
  });
});
