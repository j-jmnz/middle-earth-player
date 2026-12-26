// Rules: rr.engaged, rr.explored (data/rules/entries.json); ledger line 307081:A:1. The marks of a location that is also an enemy stay inside its card (also-mark.ts).
import { describe, expect, it } from "vitest";

import { alsoPillPlan, alsoPlaces, alsoStripPlan, ALSO_PILL } from "./also-mark.ts";
import { STRIP, stripCountBox } from "../under-mark.ts";
import { TOKEN } from "../token-spots.ts";

const rect = (w: number) => ({ x: 100, y: 10, w, h: 60 });
const strip = (w: number, extra: Partial<Parameters<typeof alsoStripPlan>[0]> = {}) => alsoStripPlan({ rect: rect(w), spaced: 30, tight: 23, count: null, progress: true, resources: false, s: 1, ...extra });
const ends = (plan: ReturnType<typeof strip>) => {
  const half = ((plan.tight ? 23 : 30) * plan.k) / 2;
  return [plan.x - half, plan.x + half] as const;
};

describe("the progress strip of a location that is also an enemy", () => {
  it("keeps its text inside the card, left of what stands at the strip's right end", () => {
    for (let w = 30; w <= 90; w += 1) {
      for (const count of [null, 6]) {
        for (const progress of [false, true]) {
          const plan = strip(w, { count, progress });
          const [from, to] = ends(plan);
          const end = count != null ? stripCountBox(rect(w), count, 1, null, plan.bare).x : plan.token ? 100 + w - TOKEN : 100 + w;
          expect(from, `${w} ${count} ${progress}`).toBeGreaterThanOrEqual(100);
          expect(to, `${w} ${count} ${progress}`).toBeLessThanOrEqual(end);
        }
      }
    }
  });

  it("draws no progress token beside a held count, and drops it where no text fits beside it", () => {
    expect(strip(80, { count: 6 })).toMatchObject({ token: false, tight: false, bare: false, k: 1 });
    expect(strip(42, { count: 6 })).toMatchObject({ token: false, tight: true, bare: true });
    expect(strip(80)).toMatchObject({ token: true, tight: false, x: 140 });
    expect(strip(46)).toMatchObject({ token: true, tight: true });
    expect(strip(42)).toMatchObject({ token: false, tight: false, k: 1 });
  });
});

describe("the Attack, Defense and cost pill", () => {
  const widths = [17, 17, 22];

  it("holds the three where they fit, closer on a narrow card, and the cost alone on a narrower one", () => {
    expect(alsoPillPlan(80, widths, 1)).toEqual({ from: 0, gap: ALSO_PILL.gap, width: 72 });
    expect(alsoPillPlan(64, widths, 1)).toEqual({ from: 0, gap: ALSO_PILL.gap, width: 64 });
    expect(alsoPillPlan(60, widths, 1)).toEqual({ from: 0, gap: 2, width: 60 });
    expect(alsoPillPlan(42, widths, 1)).toEqual({ from: 2, gap: ALSO_PILL.gap, width: 30 });
  });

  it("stands clear of the chip, which stays on the card above the strip", () => {
    for (let h = 44; h <= 120; h += 1) {
      for (const raised of [true, false]) {
        const { pill, chip } = alsoPlaces(h, 1, raised, true);
        expect(chip! + 15, `${h}`).toBeLessThanOrEqual(h - STRIP);
        expect(pill + ALSO_PILL.height, `${h}`).toBeLessThanOrEqual(chip!);
        expect(pill, `${h}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("keeps its place on a tall card and on one with no chip", () => {
    expect(alsoPlaces(78, 1, true, true)).toEqual({ pill: 27, chip: 41 });
    expect(alsoPlaces(78, 1, false, false)).toEqual({ pill: 46, chip: null });
  });
});
