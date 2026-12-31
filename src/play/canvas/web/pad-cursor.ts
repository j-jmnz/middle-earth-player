// The gamepad's cursor on the drawn table (docs/design-system-table.md, Gamepad): the card or pile it stands on, and the box of each slot it can go to. Pure over the layout's slots, so a test reads it on a
// layout; web/pad-table.ts holds the table it works on and web/pad-cursor-layer.tsx draws the ring. The hand is one place to the cursor: standing on it raises it, as LB and RB do (web/hand-keys.ts).
import { bandBounds, hitBounds, hitSlot, shownBounds, type ZoneRect } from "../../layout/hits.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";
import { inHand } from "../../layout/slots.ts";
import { contextTarget } from "./hand-pointer.ts";

/** The cursor's place that is the whole hand. */
export const HAND_SPOT = "hand";

export type CursorSpot = { id: string; rect: Rect };

const middle = (rect: Rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

/** The part of a slot a click on its middle lands on, or null when others cover it: the card as it shows, or an attachment's peek under its host. */
export function reachOf(slots: readonly CardSlot[], index: number): Rect | null {
  const slot = slots[index];
  if (!slot) return null;
  const places = slot.kind === "attachment" ? [bandBounds(slot), hitBounds(slot)] : [shownBounds(slot), hitBounds(slot)];
  return places.find((rect) => hitSlot(slots, middle(rect).x, middle(rect).y) === index) ?? null;
}

function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return { x, y, w: Math.max(...rects.map((rect) => rect.x + rect.w)) - x, h: Math.max(...rects.map((rect) => rect.y + rect.h)) - y };
}

/** Every place the cursor can stand on, those that glow first: a card or a pile a click or a right click does something on, a zone the open moment asks about, and the hand as one. */
export function cursorSpots(slots: readonly CardSlot[], glow: ReadonlySet<string>, asked: readonly ZoneRect[] = []): readonly CursorSpot[] {
  const spots: CursorSpot[] = [];
  const hand: CardSlot[] = [];
  slots.forEach((slot, index) => {
    if (inHand(slot)) {
      hand.push(slot);
      return;
    }
    if (!glow.has(slot.id) && contextTarget(undefined, slot).kind === "none") return;
    const rect = reachOf(slots, index);
    if (rect !== null) spots.push({ id: slot.id, rect });
  });
  const lit = [...asked.map((zone) => ({ id: zone.id, rect: { x: zone.x, y: zone.y, w: zone.w, h: zone.h } })), ...spots.filter((spot) => glow.has(spot.id))];
  const rest = spots.filter((spot) => !glow.has(spot.id));
  return [...lit, ...rest, ...(hand.length > 0 ? [{ id: HAND_SPOT, rect: around(hand) }] : [])];
}

/** Where the cursor goes when the cards that glow change: to the first one that glows on the table, when a new question lights some and the cursor's is not one of them; else it stays. */
export function cursorFor(at: string | null, spots: readonly CursorSpot[], glow: ReadonlySet<string>): string | null {
  if (at !== null && glow.has(at)) return at;
  return spots.find((spot) => glow.has(spot.id))?.id ?? at;
}
