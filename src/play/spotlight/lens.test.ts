// The Mordor stage's lens and bed of embers (spotlight/lens.ts; docs/design-system-table.md, Spotlight).
import { describe, expect, it } from "vitest";

import { BAR_TOP, TOP_BAR } from "../chrome/top-bar-layout.ts";
import { BED, bedEmbers, LENS, lensHalfWidth, lensOf, usesLens } from "./lens.ts";
import { SPOT } from "./shape.ts";
import { stageOf, type Stage, type StageArea } from "./stage.ts";

const area = (width: number, height: number): StageArea => ({ width, height, origin: { x: 0, y: 0 }, safe: { top: 0, right: 0, bottom: 0, left: 0 } });
// The foot of the top bar at Medium with no inset: the lens keeps its top point below it.
const TOP = BAR_TOP + TOP_BAR;
const SIZES: [number, number][] = [[844, 390], [390, 844], [1024, 768], [1280, 500], [360, 640]];

function stagesAt(width: number, height: number): Stage[] {
  const a = area(width, height);
  const card = { w: 51, h: 71 };
  return [stageOf(a, card, 1, false), stageOf(a, card, 3, true), stageOf(a, card, 4, false)];
}

describe("the Mordor stage", () => {
  it("draws the lens on Mordor only", () => {
    expect(usesLens("mordor")).toBe(true);
    expect(usesLens("dark")).toBe(false);
    expect(usesLens("light")).toBe(false);
  });

  it("keeps the lens clear over the cards, the push-in and the readouts at the sizes the spotlight uses", () => {
    for (const [width, height] of SIZES) {
      for (const stage of stagesAt(width, height)) {
        const lens = lensOf(width, height, [stage], TOP);
        const rects = [...stage.attackers, stage.target, ...(stage.shadow ? [stage.shadow] : [])];
        for (const rect of rects) {
          for (const x of [rect.x, rect.x + rect.w]) {
            // Both the top and the foot of the card, and the readouts under the feet.
            for (const y of [rect.y, rect.y + rect.h, rect.y + rect.h + LENS.below * stage.cardH]) {
              expect(Math.abs(x - lens.cx), `${width}x${height} x ${x} y ${y}`).toBeLessThan(lensHalfWidth(lens, y - lens.cy));
            }
          }
        }
      }
    }
  });

  it("is at least a share of the stage's width at its widest, pointed at the top bar's foot where the cards leave it room", () => {
    for (const [width, height] of SIZES) {
      const lens = lensOf(width, height, stagesAt(width, height).slice(0, 1), TOP);
      expect(lensHalfWidth(lens, 0) * 2).toBeGreaterThanOrEqual(width * LENS.minWidth - 1);
      const stage = stagesAt(width, height)[0]!;
      // Cards taller than the room above the middle keep the lens as tall as they need; otherwise its point is the bar's foot.
      const cardsNeed = ((0.5 + LENS.below) * stage.cardH * LENS.push + LENS.pad * stage.cardH) * LENS.tipRoom;
      expect(lens.cy - lens.reach).toBeGreaterThanOrEqual(Math.min(TOP, lens.cy - cardsNeed) - 1e-6);
      expect(lens.cy - lens.reach).toBeLessThanOrEqual(Math.max(TOP, lens.cy - cardsNeed) + 1e-6);
      expect(lens.cy).toBeCloseTo(height * SPOT.centerY, 6);
      expect(lensHalfWidth(lens, lens.reach)).toBeCloseTo(0, 3);
    }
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
