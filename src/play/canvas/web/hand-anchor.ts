// Where the risen hand stands on the web and the desktop (docs/design-system-table.md, Pointer and keys): the phone centres the spread on the canvas (`spreadLayout`,
// hand-scrub.ts), which suits a hand that fills a phone's width. On a wide canvas the resting hand stands at the left gutter and a short hand is far from the canvas's
// middle, so a pointer on a resting card was outside the risen hand and the hand closed under it. The web's spread (hand-scrub.canvaskit.ts, which serves `spreadLayout` on
// the web platform only) is the same spread moved sideways to stand over the resting hand: centred on its middle and held inside the room the hand has, the hand's zone
// less the margin a turned card's corner needs (never under the command column, which is outside the layout's width). Pure geometry; nothing here sends an intent.
import type { SpreadSlot } from "../hand-scrub.ts";
import type { Rect, TableLayout } from "../../layout/layout.ts";

// The spread's fields, so the helper takes the phone's `Spread` without importing the module the web variant replaces.
type Anchored = { slots: readonly SpreadSlot[]; centers: readonly number[]; left: number; right: number; room: { left: number }; strip: Rect };

/** The sideways move that puts `spread` over the resting hand: centred on it, and held inside the hand's zone and the canvas margin; centred on the zone when it is wider. */
export function anchorShift(spread: Anchored, layout: Pick<TableLayout, "width" | "slots" | "zones">): number {
  const resting = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
  const first = spread.slots[0];
  if (resting.length === 0 || !first) return 0;
  const want = (Math.min(...resting.map((slot) => slot.x)) + Math.max(...resting.map((slot) => slot.x + slot.w))) / 2 - (spread.left + spread.right) / 2;
  const zone: Rect = layout.zones.hand;
  // The margin the centred row keeps from the sides: the edge, or the reach of the most turned card's corner.
  const widest = Math.max(...spread.slots.map((slot) => Math.abs(slot.tilt)));
  const overhang = (first.h * Math.sin(widest)) / 2 - (first.w * (1 - Math.cos(widest))) / 2;
  const margin = Math.max(spread.room.left, overhang);
  const lo = Math.max(zone.x, margin) - spread.left;
  const hi = Math.min(zone.x + zone.w, layout.width - margin) - spread.right;
  if (lo > hi) return (lo + hi) / 2;
  return Math.min(hi, Math.max(lo, want));
}

/** `spread` moved sideways by `shift`: its slots, centres and ends; the rest (heights, the strip, the room) stays. */
export function shiftSpread<T extends Anchored>(spread: T, shift: number): T {
  if (shift === 0) return spread;
  return { ...spread, slots: spread.slots.map((slot) => ({ ...slot, x: slot.x + shift })), centers: spread.centers.map((x) => x + shift), left: spread.left + shift, right: spread.right + shift };
}

/**
 * The web's spread: moved over the resting hand, with the strip where a hover opens it cut to the resting hand's own width (the strip is the zone's whole width, so on a
 * wide canvas the empty bar beside a short hand would open a hand that stands elsewhere).
 */
export function anchorSpread<T extends Anchored>(spread: T, layout: Pick<TableLayout, "width" | "slots" | "zones">): T {
  const moved = shiftSpread(spread, anchorShift(spread, layout));
  const resting = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
  if (resting.length === 0) return moved;
  const x = Math.min(...resting.map((slot) => slot.x));
  const end = Math.max(...resting.map((slot) => slot.x + slot.w));
  return { ...moved, strip: { ...moved.strip, x, w: end - x } };
}
