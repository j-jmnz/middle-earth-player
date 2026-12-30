// Where the risen hand of a finger's scrub stands on the web and the desktop (docs/design-system-table.md, Pointer and keys). The phone centres the spread on the
// canvas (`spreadLayout`, hand-scrub.ts), which suits a hand that fills a phone's width; on a wide canvas the resting hand stands at the left gutter and a short hand
// is far from the canvas's middle. The web's spread (hand-scrub.canvaskit.ts, which serves `spreadLayout` on the web platform only) is the same spread moved sideways
// to stand over the resting hand: centred on its middle and held inside the room the hand has, the hand's zone less the margin a turned card's corner needs (never
// under the command column, which is outside the layout's width). Its strip is the zone's, as on the phone, so a finger's scrub starts on the whole strip. Pure
// geometry; nothing here sends an intent. A mouse raises no spread (hand-hover.ts).
import type { SpreadSlot } from "../hand-scrub.ts";
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";

// The spread's fields, so the helper takes the phone's `Spread` without importing the module the web variant replaces (hand-scrub.canvaskit.ts imports this file).
type Anchored = { slots: readonly SpreadSlot[]; centers: readonly number[]; left: number; right: number; room: { left: number }; strip: Rect };
type Laid = Pick<TableLayout, "width" | "slots" | "zones" | "halves">;

// The hand cards of the player asked now (slots.ts, inHand; written out here, since this module imports no value).
const resting = (slots: readonly CardSlot[]): CardSlot[] => slots.filter((slot) => slot.zone === "hand" && slot.kind === "card" && slot.other !== true);

// The sideways moves that keep the spread inside the hand's zone and the canvas margin: the edge, or the reach of the most turned card's corner.
function limits(spread: Anchored, layout: Laid): { lo: number; hi: number } {
  const first = spread.slots[0];
  const zone: Rect = layout.zones.hand;
  const widest = Math.max(0, ...spread.slots.map((slot) => Math.abs(slot.tilt)));
  const overhang = first ? (first.h * Math.sin(widest)) / 2 - (first.w * (1 - Math.cos(widest))) / 2 : 0;
  const margin = Math.max(spread.room.left, overhang);
  return { lo: Math.max(zone.x, margin) - spread.left, hi: Math.min(zone.x + zone.w, layout.width - margin) - spread.right };
}

// `want` held to the limits; centred on them when the spread is wider than the room.
function held(want: number, { lo, hi }: { lo: number; hi: number }): number {
  if (lo > hi) return (lo + hi) / 2;
  return Math.min(hi, Math.max(lo, want));
}

/** The sideways move that puts `spread` over the resting hand: centred on it, and held inside the hand's zone and the canvas margin; centred on the zone when it is wider. */
export function anchorShift(spread: Anchored, layout: Laid): number {
  const cards = resting(layout.slots);
  // At the table that shows both players the spread already lies over the hand (hand-scrub.ts), and a long one runs on over the other half.
  if (cards.length === 0 || !spread.slots[0] || layout.halves) return 0;
  const want = (Math.min(...cards.map((slot) => slot.x)) + Math.max(...cards.map((slot) => slot.x + slot.w))) / 2 - (spread.left + spread.right) / 2;
  return held(want, limits(spread, layout));
}

/** The web's spread: moved sideways over the resting hand (its slots, centres and ends; the heights, the strip and the room stay). */
export function anchorSpread<T extends Anchored>(spread: T, layout: Laid): T {
  const shift = anchorShift(spread, layout);
  if (shift === 0) return spread;
  return { ...spread, slots: spread.slots.map((slot) => ({ ...slot, x: slot.x + shift })), centers: spread.centers.map((x) => x + shift), left: spread.left + shift, right: spread.right + shift };
}
