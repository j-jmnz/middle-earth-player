// Where a sphere token's disc, glyph and count pill stand (token-spots.ts, sphereTokenParts), and which cards wear one (resourceMark).
import { describe, expect, it } from "vitest";

import { sphereTokenParts, tokenSpot, TOKEN } from "./token-spots.ts";
import { resourceMark } from "./table-canvas-views.ts";

describe("sphereTokenParts", () => {
  // A card 60 pt wide and 84 tall at the origin: the token's room is the 19 pt from the left edge and the 20 pt from the foot.
  const room = (s: number) => ({ right: (TOKEN + 1) * s, top: 84 * s - (TOKEN + 2) * s });
  const at = (s: number) => tokenSpot({ x: 0, y: 0, w: 60 * s, h: 84 * s }, "resources", s);

  it("puts the glyph on the disc, and the pill on the disc's upper right, inside the token's room", () => {
    const { cx, cy } = at(1);
    const { disc, glyph, pill } = sphereTokenParts(cx, cy, 6);
    expect(glyph.x + glyph.size / 2).toBe(disc.cx);
    expect(glyph.y + glyph.size / 2).toBe(disc.cy);
    expect(pill.x + pill.w / 2).toBeGreaterThan(disc.cx);
    expect(pill.y + pill.h / 2).toBeLessThan(disc.cy);
    expect(pill.x + pill.w).toBeLessThanOrEqual(room(1).right);
    expect(pill.y).toBeGreaterThanOrEqual(room(1).top);
    expect(disc.cx - disc.r).toBeGreaterThan(0);
    expect(disc.cy + disc.r).toBeLessThan(84);
  });

  it("slides a two-digit count's wider pill left, so it still ends inside the room", () => {
    const { cx, cy } = at(1);
    const one = sphereTokenParts(cx, cy, 6).pill;
    const two = sphereTokenParts(cx, cy, 13).pill;
    expect(two.w).toBeGreaterThan(one.w);
    expect(two.x).toBeLessThan(one.x);
    expect(two.x + two.w).toBeLessThanOrEqual(room(1).right);
  });

  it("scales with the UI scale", () => {
    const { cx, cy } = at(1.5);
    const { pill } = sphereTokenParts(cx, cy, 13 * 1.5, 1.5);
    expect(pill.x + pill.w).toBeLessThanOrEqual(room(1.5).right + 1e-9);
    expect(pill.y).toBeGreaterThanOrEqual(room(1.5).top - 1e-9);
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
