// The hand's cards along the bottom edge of the table (docs/design-system-table.md, Spacing and the play area's rows): their size, and the fan they stand in. Pure.
import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import { ASPECT, rowXs, slotOf } from "./slots.ts";

// The fan's drop per card from the middle, in Medium's points.
const FAN_DROP = 2;
// The narrowest hand card, in Medium's points.
const HAND_FLOOR = 36;

/**
 * The size of a hand card: the table's card while `count` cards fit across `width` with each covering at most half of the one under
 * it; past that, the largest card that does (user request, 2026-11-01: a long hand overlaps by up to half a card before its cards
 * shrink, and fills the strip). Never under 36 pt; at the floor the cards overlap more.
 */
export function handCardSize(card: { w: number; h: number }, width: number, count: number, scale = 1): { w: number; h: number } {
  if (count <= 1) return card;
  const w = Math.max(Math.round(HAND_FLOOR * scale), Math.min(card.w, Math.floor((2 * width) / (count + 1))));
  return w === card.w ? card : { w, h: Math.round(w * ASPECT) };
}

/**
 * The hand fans along the bottom edge, a slight turn from the middle out, overlapping evenly when it is long, each card covering at
 * most half of the one under it before the cards narrow (handCardSize). The picked card (`raised`) rises whole, its foot at `foot`.
 */
export function placeHand(entries: readonly ZoneEntry[], hand: Rect, card: { w: number; h: number }, out: CardSlot[], at: { raised: string | null; foot: number; gap: number; scale: number }): void {
  const size = handCardSize(card, hand.w, entries.length, at.scale);
  const xs = rowXs(entries.map(() => size.w), hand.x, hand.w, at.gap);
  const middle = (entries.length - 1) / 2;
  entries.forEach((entry, index) => {
    const offset = index - middle;
    const raised = at.raised === entry.card.id;
    const y = raised ? at.foot - size.h : hand.y + Math.abs(offset) * FAN_DROP * at.scale;
    out.push(slotOf(entry.card, "hand", "card", { x: xs[index] ?? hand.x, y, w: size.w, h: size.h }, false, raised ? 0 : offset * 0.03));
  });
}
