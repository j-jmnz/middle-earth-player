// What the canvas reads of the table that shows both players (both-layout.ts).
import { describe, expect, it } from "vitest";

import { bothLayout, engagedZones, halfTally } from "./both-layout.ts";
import type { HalfViews } from "../../layout/halves.ts";
import type { LayoutViews, PileViews } from "../../layout/layout.ts";
import { PILES, TABLE_ZONES } from "../../store/selectors.ts";

const half = (seat: number): HalfViews => ({
  seat,
  views: Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat, entries: [] }])) as unknown as LayoutViews,
  piles: Object.fromEntries(PILES.map((pile) => [pile, { pile, seat, ids: ["x"], top: null }])) as unknown as PileViews,
});

describe("both players on the canvas", () => {
  it("stands Player 1 left whoever is asked, and marks the one asked", () => {
    for (const [asked, other] of [[0, 1], [1, 0]] as const) {
      const layout = bothLayout(1280, 660, half(asked), half(other), { dock: 316 });
      expect(layout.halves?.map((one) => [one.seat, one.acting])).toEqual([[0, asked === 0], [1, asked === 1]]);
      expect(engagedZones(layout)).toEqual(layout.halves?.map((one) => one.zones.engaged));
    }
  });

  it("puts a half's Sphere totals over its deck, inside the column of the dial", () => {
    const layout = bothLayout(1440, 840, half(0), half(1), { dock: 316 });
    for (const one of layout.halves ?? []) {
      const box = halfTally(one, 1, false);
      if (!box) throw new Error("no room for the totals");
      expect(box.x).toBeGreaterThanOrEqual(one.dial.x);
      expect(box.y + box.h).toBeLessThanOrEqual(one.piles.deck.y);
    }
  });
});
