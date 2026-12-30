// The hand as a row of places, for a card dragged along it (docs/design-system-table.md, Order the hand): where each place's centre is, which place a dragged card is over, and
// how far a card of the hand moves aside while the gap is open. Pure geometry over the layout's own hand slots, run on the UI thread by the gesture (hand-gestures.native.ts) and
// the canvas (hand-scrub.native.tsx). A card dropped in a gap stands where the next layout puts it, so the row does not move when the order changes.
import type { TableLayout } from "../../layout/layout.ts";
import { handSlots } from "../hand-scrub.ts";

// How far above the hand's top the dragged card still counts as over it, in points at Medium.
const ABOVE = 12;

export type RowPlace = { x: number; y: number; tilt: number };
/** `key` names the hand's cards in their order: a gap opened over another row moves nothing. `ids` are the cards, `places` their centres. */
export type HandRow = { key: string; ids: readonly string[]; places: readonly RowPlace[]; top: number };
export const NO_ROW: HandRow = { key: "", ids: [], places: [], top: Infinity };

/** The row of the layout's hand. A hand of one card has nothing to order, and no row. */
export function handRow(layout: TableLayout): HandRow {
  const slots = handSlots(layout);
  if (slots.length < 2) return NO_ROW;
  const ids = slots.map((slot) => slot.id);
  return {
    key: ids.join(),
    ids,
    places: slots.map((slot) => ({ x: slot.x + slot.w / 2, y: slot.y + slot.h / 2, tilt: slot.tilt })),
    top: layout.zones.hand.y - ABOVE * (layout.scale ?? 1),
  };
}

/** The place a dragged card is over: the one whose centre is nearest the card's own (`cardX`), or -1 while the finger (`y`) is above the hand. */
export function placeOver(row: HandRow, cardX: number, y: number): number {
  "worklet";
  if (y < row.top) return -1;
  let best = -1;
  let gap = Infinity;
  for (let index = 0; index < row.places.length; index += 1) {
    const away = Math.abs((row.places[index]?.x ?? 0) - cardX);
    if (away < gap) {
      gap = away;
      best = index;
    }
  }
  return best;
}

/**
 * The place card `at` stands in while card `from` is dragged and the gap is at `gap`, which moves between two places as a fraction. The dragged card's own faint copy stands in
 * the gap, and the others close over the place it left.
 */
export function placeWithGap(at: number, from: number, gap: number): number {
  "worklet";
  if (from < 0) return at;
  if (at === from) return gap;
  const among = at > from ? at - 1 : at;
  return among + Math.min(1, Math.max(0, among - gap + 1));
}

export const REST = { dx: 0, dy: 0, rot: 0 };

/** What moves card `at` from its own place to the one the gap gives it. */
export function gapPose(row: HandRow, at: number, from: number, gap: number): { dx: number; dy: number; rot: number } {
  "worklet";
  const own = row.places[at];
  const place = placeWithGap(at, from, gap);
  const low = row.places[Math.floor(place)];
  const high = row.places[Math.ceil(place)];
  if (!own || !low || !high || place === at) return REST;
  const share = place - Math.floor(place);
  return { dx: low.x + (high.x - low.x) * share - own.x, dy: low.y + (high.y - low.y) * share - own.y, rot: low.tilt + (high.tilt - low.tilt) * share - own.tilt };
}
