// What a hover on the resting hand does as it opens the hand (docs/design-system-table.md, Pointer and keys). Apart from hand-anchor.ts, which the web's spread
// (hand-scrub.canvaskit.ts) imports, because this file reads the hit test (hand-hover.ts), which imports the spread module the web variant replaces.
import { restingStrip, shiftSpread, slideShift } from "./hand-anchor.ts";
import { restingCardAt, risenCardAt } from "../hand-hover.ts";
import type { Spread } from "../hand-scrub.ts";
import type { TableLayout } from "../../layout/layout.ts";

/**
 * What a hover on the resting hand does as it opens the hand: the slide that puts the resting card under the pointer under it (`slideShift`), and the card to lift: that
 * resting card, or, where the room held the spread back (a spread wider than the resting hand at the canvas's edge) and a neighbour is the one drawn under the pointer, that
 * one, so the lift does not jump on the next move. `card` is -1 when the pointer is not on the resting hand.
 */
export function openingAt(base: Spread, layout: Pick<TableLayout, "width" | "slots" | "zones">, x: number, y: number): { shift: number; card: number } {
  const cut = restingStrip(base, layout);
  const card = restingCardAt(cut, layout.slots, x, y);
  if (card < 0) return { shift: 0, card };
  const shift = slideShift(base, layout, card, x);
  const seen = risenCardAt(restingStrip(shiftSpread(base, shift), layout), x, y, -1);
  return { shift, card: seen >= 0 ? seen : card };
}
