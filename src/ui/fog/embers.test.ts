import { describe, expect, it } from "vitest";

import { cinderAngle, cinderHeight, cinderWidth, emberDx, emberDy, emberHeading, emberHot, pathHeading, SPIN, emberLight, emberList, emberU, LAYERS, type Embers } from "./embers.ts";

const embers: Embers = { count: 12, from: { x: [0.1, 0.9], y: [0.55, 1] }, rise: 0.45, life: [10, 16], size: [1.2, 2.6], sway: 10, alpha: 0.8, rgb: [[255, 197, 107], [196, 42, 32]] };
const deep: Embers = { ...embers, count: 300, depth: { far: 0.45, near: 0.1 } };

describe("emberList", () => {
  it("is the same list on every draw, with one ember for each count, in the band", () => {
    const list = emberList(embers);
    expect(emberList({ ...embers })).toEqual(list);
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
      expect(ember.layer).toBe("mid");
    }
  });

  it("takes the glow's colours in turn and spreads the embers across the band's width", () => {
    const list = emberList(embers);
    expect(list.map((ember) => ember.rgb[0])).toEqual(list.map((_, index) => (index % 2 === 0 ? 255 : 196)));
    const xs = list.map((ember) => ember.x);
    expect(Math.min(...xs)).toBeLessThan(0.2);
    expect(Math.max(...xs)).toBeGreaterThan(0.8);
  });

  it("keeps the near layer out of a clear stretch, on both sides of it, and no gust carries one in; the far and middle layers spread over the whole band", () => {
    const list = emberList({ ...embers, count: 240, sway: 30, from: { x: [0, 1], y: [0.55, 1] }, clear: [0.1, 0.9], depth: { far: 0.3, near: 0.2 } });
    const near = list.filter((e) => e.layer === "near");
    expect(near.length).toBeGreaterThan(20);
    expect(near.filter((e) => e.x > 0.1 && e.x < 0.9)).toEqual([]);
    expect(near.some((e) => e.x <= 0.1)).toBe(true);
    expect(near.some((e) => e.x >= 0.9)).toBe(true);
    for (const ember of near) {
      for (let at = 0; at < ember.path.length; at += 3) {
        const x = ember.x * 320 + (ember.path[at + 1] ?? 0);
        if (ember.x <= 0.1) expect(x).toBeLessThanOrEqual(0.1 * 320 + 1e-9);
        else expect(x).toBeGreaterThanOrEqual(0.9 * 320 - 1e-9);
      }
    }
    for (const layer of ["far", "mid"] as const) expect(list.some((e) => e.layer === layer && e.x > 0.3 && e.x < 0.7), layer).toBe(true);
  });

  it("gives a middle ember that starts in the column less light than the same ember outside it", () => {
    const open = emberList({ ...embers, count: 200, depth: { far: 0.3, near: 0.2 } });
    const column = emberList({ ...embers, count: 200, depth: { far: 0.3, near: 0.2 }, clear: [0.1, 0.9] });
    const dimmed = column.filter((e, at) => e.layer === "mid" && e.x > 0.1 && e.x < 0.9 && open[at]?.alpha !== undefined && e.alpha < (open[at]?.alpha ?? 0));
    expect(dimmed.length).toBeGreaterThan(10);
  });
});

describe("depth", () => {
  const list = emberList(deep);
  const of = (layer: string) => list.filter((e) => e.layer === layer);

  it("shares the embers over three layers, far ones small, dim and slow, near ones large, blurred and quick", () => {
    expect(of("far").length / 300).toBeCloseTo(0.45, 1);
    expect(of("near").length / 300).toBeCloseTo(0.1, 1);
    for (const layer of ["far", "mid", "near"] as const) {
      const by = LAYERS[layer];
      for (const e of of(layer)) {
        expect(e.size).toBeGreaterThanOrEqual(deep.size[0] * by.size - 1e-9);
        expect(e.size).toBeLessThanOrEqual(deep.size[1] * by.size + 1e-9);
        expect(e.life).toBeGreaterThanOrEqual(deep.life[0] * by.life - 1e-9);
        expect(e.life).toBeLessThanOrEqual(deep.life[1] * by.life + 1e-9);
        expect(e.alpha).toBeLessThanOrEqual(deep.alpha * by.alpha + 1e-9);
        expect(e.blur).toBe(by.blur);
      }
    }
    expect(of("far")[0]!.size).toBeLessThan(1.2);
    expect(of("near").every((e) => e.blur > 0)).toBe(true);
    const speed = (e: { rise: number; life: number }) => e.rise / e.life;
    expect(speed(of("near")[0]!)).toBeGreaterThan(speed(of("mid")[0]!));
    expect(speed(of("far")[0]!)).toBeLessThan(speed(of("mid")[0]!));
  });

  it("makes about a third of the embers beyond the far layer streaks, and about a third of the middle ones that are not cinders", () => {
    const near = list.filter((e) => e.layer !== "far");
    expect(near.filter((e) => e.form === "streak").length / near.length).toBeGreaterThan(0.25);
    expect(near.filter((e) => e.form === "streak").length / near.length).toBeLessThan(0.45);
    const mid = of("mid").filter((e) => e.form !== "streak");
    expect(mid.filter((e) => e.form === "cinder").length / mid.length).toBeGreaterThan(0.2);
    expect(mid.filter((e) => e.form === "cinder").length / mid.length).toBeLessThan(0.4);
    expect(of("far").every((e) => e.form === "dot")).toBe(true);
    expect(of("near").every((e) => e.form !== "cinder")).toBe(true);
    expect(of("near").some((e) => e.form === "streak")).toBe(true);
  });
});

describe("a climb", () => {
  const list = emberList(deep);
  const steps = (path: readonly number[]) => Array.from({ length: path.length / 3 - 1 }, (_, n) => ({ at: path[3 * n + 3]! - path[3 * n]!, dx: path[3 * n + 4]! - path[3 * n + 1]!, dy: path[3 * n + 5]! - path[3 * n + 2]! }));

  it("runs through its whole life in rising time and ends exactly `rise` up", () => {
    for (const e of list) {
      expect(e.path.slice(0, 3)).toEqual([0, 0, 0]);
      expect(e.path.at(-3)).toBeCloseTo(1, 12);
      expect(e.path.at(-1)).toBeCloseTo(-e.rise, 12);
      for (const step of steps(e.path)) expect(step.at).toBeGreaterThan(0);
    }
  });

  it("is uneven: steps of different length, sudden wide gusts, and some downdrafts", () => {
    const all = list.flatMap((e) => steps(e.path).map((step) => ({ ...step, gust: 10 * 1.6 * LAYERS[e.layer].gust })));
    expect(all.some((s) => Math.abs(s.dx) > 0.75 * s.gust)).toBe(true);
    expect(all.some((s) => s.dy > 0)).toBe(true);
    const mid = list.find((e) => e.layer === "mid")!;
    expect(new Set(steps(mid.path).map((s) => s.at.toFixed(3))).size).toBeGreaterThan(5);
  });

  it("is read in straight steps between its stops, and the same a life later", () => {
    const e = list[0]!;
    expect(emberDx(e, 0)).toBe(0);
    expect(emberDy(e, 0)).toBe(0);
    expect(emberDy(e, 1 - 1e-9)).toBeCloseTo(-e.rise, 6);
    const at = e.path[3]! / 2;
    expect(emberDx(e, at)).toBeCloseTo(e.path[4]! * 0.5, 6);
    expect(emberU(e, 3.2 + e.life)).toBeCloseTo(emberU(e, 3.2), 9);
  });

  it("turns a streak along the step it is on", () => {
    const e = list.find((x) => x.form === "streak")!;
    const u = (e.path[0]! + e.path[3]!) / 2;
    const dx = e.path[4]! - e.path[1]!;
    const dy = (e.path[5]! - e.path[2]!) * 700;
    expect(emberHeading(e, u, 700)).toBeCloseTo(Math.atan2(dy, dx) + Math.PI / 2, 9);
  });
});

describe("a streak's heading", () => {
  const streak = emberList(deep).find((x) => x.form === "streak")!;

  it("turns the last row along the step before it, not past the end of the path", () => {
    const rows = streak.path.length / 3;
    const last = streak.path.length - 3;
    const dx = streak.path[last + 1]! - streak.path[last - 2]!;
    const dy = (streak.path[last + 2]! - streak.path[last - 1]!) * 700;
    expect(pathHeading(streak.path, rows - 1, 700)).toBeCloseTo(Math.atan2(dy, dx) + Math.PI / 2, 9);
    expect(pathHeading(streak.path, rows - 1, 700)).toBe(pathHeading(streak.path, rows - 2, 700));
    expect(emberHeading(streak, 1 - 1e-9, 700)).toBe(pathHeading(streak.path, rows - 2, 700));
  });
});

describe("light and heat", () => {
  const list = emberList(deep);

  it("is dark at both ends of a life, flickers between and never passes its brightest", () => {
    for (const e of list) {
      expect(emberLight(e, 0)).toBe(0);
      expect(emberLight(e, 1 - 1e-9)).toBeLessThan(1e-6);
      const seen = new Set<string>();
      for (let u = 0.05; u < 0.9; u += 0.01) {
        const light = emberLight(e, u);
        expect(light).toBeGreaterThanOrEqual(0);
        expect(light).toBeLessThanOrEqual(1);
        seen.add(light.toFixed(2));
      }
      expect(seen.size).toBeGreaterThan(4);
    }
  });

  it("is hot until it cools, then red, and all cooled when it goes out", () => {
    for (const e of list) {
      expect(e.cool).toBeGreaterThanOrEqual(0.35);
      expect(e.cool).toBeLessThanOrEqual(0.65);
      expect(emberHot(e, 0)).toBe(1);
      expect(emberHot(e, e.cool)).toBe(1);
      expect(emberHot(e, (e.cool + 1) / 2)).toBeCloseTo(0.5, 9);
      expect(emberHot(e, 1 - 1e-9)).toBeLessThan(1e-6);
    }
  });

  it("never reads a negative clock as anything but a place in its life", () => {
    const e = list[0]!;
    const u = emberU(e, -1234.5);
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThan(1);
    expect(emberU(e, -e.offset)).toBeCloseTo(0, 9);
  });

  it("gives a round grain of the middle layer a higher floor than the rest", () => {
    const dots = list.filter((x) => x.layer === "mid" && x.form === "dot");
    expect(dots.length).toBeGreaterThan(10);
    for (const e of dots) for (let n = 2; n < e.flicker.length - 4; n += 2) expect(e.flicker[n + 1]).toBeGreaterThanOrEqual(0.6);
  });

  it("turns a cinder through nothing and over, so it shows both its sides", () => {
    const e = list.find((x) => x.form === "cinder")!;
    const widths = Array.from({ length: 200 }, (_, n) => cinderWidth(e, n * 0.05));
    expect(Math.min(...widths)).toBeLessThan(-0.9);
    expect(Math.max(...widths)).toBeGreaterThan(0.9);
    expect(Math.abs(cinderHeight(e, 1.3))).toBeLessThanOrEqual(1);
    expect(cinderAngle(e, 2) - cinderAngle(e, 1)).not.toBe(0);
    // It starts `tilt` of the way round its turn on every axis, as the browser's delay puts it.
    expect(cinderWidth(e, 0)).toBeCloseTo(Math.cos(2 * Math.PI * SPIN.y * e.flip * e.tilt), 9);
  });
});
