// The table layout with only a hand, made by layout.ts as the table makes it (the pointer and geometry tests of the hand read it, not a layout drawn by hand).
import { tableFromLayout } from "./scene-kit.ts";
import { hitSlot } from "../../src/play/layout/hits.ts";
import { tableLayout, type CardSlot, type LayoutViews, type PileViews, type TableLayout } from "../../src/play/layout/layout.ts";
import { PILES, TABLE_ZONES, pileSelector, secondPilesOf, zoneSelector } from "../../src/play/store/selectors.ts";
import { zoneFactsOf } from "../../src/play/store/zone-facts.ts";

/** The table's layout for a canvas `width` pt wide (height 0.56 of it, at most 1440) with `count` cards in the hand. */
export function restingHand(count: number, width: number, height = Math.min(1440, Math.round(width * 0.56))): TableLayout {
  const t = tableFromLayout("lost-in-mirkwood", { phase: "Quest", hand: Array.from({ length: count }, () => "filler") });
  const facts = zoneFactsOf(t.ctx.cards);
  const views = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, zoneSelector(zone, 0, facts)(t.state)])) as unknown as LayoutViews;
  const piles = Object.fromEntries([...PILES, ...secondPilesOf(t.state)].map((pile) => [pile, pileSelector(pile, 0)(t.state)])) as unknown as PileViews;
  return tableLayout(width, height, views, piles, { scale: 1 });
}

/** The points on the canvas where a press lands on that resting hand card (the card's foot is below the canvas's edge). */
export function restingPoints(layout: TableLayout, slot: CardSlot): { x: number; y: number }[] {
  const points = [];
  for (const fy of [0.12, 0.3, 0.6, 0.9]) {
    for (const fx of [0.08, 0.5, 0.92]) {
      const x = slot.x + slot.w * fx;
      const y = slot.y + slot.h * fy;
      if (y < layout.height && layout.slots[hitSlot(layout.slots, x, y)]?.id === slot.id) points.push({ x, y });
    }
  }
  return points;
}
