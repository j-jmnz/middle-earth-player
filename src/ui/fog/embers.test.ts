import { describe, expect, it } from "vitest";

import { emberAt, emberLight, emberList, FADE_IN, FADE_OUT, type Embers } from "./embers.ts";

const embers: Embers = { count: 12, from: { x: [0.1, 0.9], y: [0.55, 1] }, rise: 0.45, life: [10, 16], size: [1.2, 2.6], sway: 10, alpha: 0.8, rgb: [[255, 197, 107], [196, 42, 32]] };

describe("emberList", () => {
  it("is the same list on every draw, with one ember for each count, in the band", () => {
    const list = emberList(embers);
    expect(emberList(embers)).toEqual(list);
    expect(list).toHaveLength(12);
    for (const ember of list) {
      expect(ember.x).toBeGreaterThanOrEqual(0.1);
      expect(ember.x).toBeLessThanOrEqual(0.9);
      expect(ember.y).toBeGreaterThanOrEqual(0.55);
      expect(ember.y).toBeLessThanOrEqual(1);
      expect(ember.life).toBeGreaterThanOrEqual(10);
      expect(ember.life).toBeLessThanOrEqual(16);
      expect(ember.size).toBeGreaterThanOrEqual(1.2);
      expect(ember.size).toBeLessThanOrEqual(2.6);
      expect(ember.alpha).toBeLessThanOrEqual(0.8);
    }
  });

  it("takes the colours in turn and spreads the embers across the band's width", () => {
    const list = emberList(embers);
    expect(list.map((ember) => ember.rgb[0])).toEqual(list.map((_, index) => (index % 2 === 0 ? 255 : 196)));
    const xs = list.map((ember) => ember.x);
    expect(Math.min(...xs)).toBeLessThan(0.2);
    expect(Math.max(...xs)).toBeGreaterThan(0.8);
  });
});

describe("emberLight", () => {
  it("is gone at both ends of a life, full once it has faded in, and falls after it", () => {
    expect(emberLight(0)).toBe(0);
    expect(emberLight(1)).toBe(0);
    expect(emberLight(FADE_IN)).toBe(1);
    expect(emberLight(FADE_OUT)).toBe(1);
    expect(emberLight(0.6)).toBeGreaterThan(emberLight(0.8));
    expect(emberLight(0.8)).toBeGreaterThan(emberLight(0.95));
  });
});

describe("emberAt", () => {
  const [ember] = emberList(embers);

  it("loops with no jump: a life later it is in the same place, and it is dark where it starts again", () => {
    const at = emberAt(ember!, 3.2, 400, 800);
    const later = emberAt(ember!, 3.2 + ember!.life, 400, 800);
    expect(later.x).toBeCloseTo(at.x, 6);
    expect(later.y).toBeCloseTo(at.y, 6);
    const born = emberAt(ember!, -ember!.offset, 400, 800);
    expect(born.u).toBeCloseTo(0, 9);
    expect(born.alpha).toBe(0);
    const ended = emberAt(ember!, ember!.life - ember!.offset - 1e-9, 400, 800);
    expect(ended.alpha).toBeLessThan(1e-6);
  });

  it("rises by `rise` of the screen's height over a life, and sways within its reach", () => {
    const born = emberAt(ember!, -ember!.offset, 400, 800);
    const end = emberAt(ember!, ember!.life - ember!.offset - 1e-9, 400, 800);
    expect(born.y - end.y).toBeCloseTo(0.45 * 800, 1);
    for (let t = 0; t < ember!.life; t += 0.7) expect(Math.abs(emberAt(ember!, t, 400, 800).x - ember!.x * 400)).toBeLessThanOrEqual(ember!.sway + 1e-9);
  });

  it("never reads a negative clock as anything but a place in its life", () => {
    const at = emberAt(ember!, -1234.5, 400, 800);
    expect(at.u).toBeGreaterThanOrEqual(0);
    expect(at.u).toBeLessThan(1);
  });

  it("starts none inside a clear stretch, and some on each side of it", () => {
    const list = emberList({ ...embers, count: 40, from: { x: [0, 1], y: [0.55, 1] }, clear: [0.1, 0.9] });
    expect(list.filter((e) => e.x > 0.1 && e.x < 0.9)).toEqual([]);
    expect(list.some((e) => e.x <= 0.1)).toBe(true);
    expect(list.some((e) => e.x >= 0.9)).toBe(true);
  });
});
