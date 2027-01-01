// What the canvas reads of the table that shows both players (layout/halves.ts; docs/design-system-table.md, Both players): the two halves in the order they stand, which places the engagement areas have, and
// where a half's Sphere totals go. Pure, so a test reads it.
import type { HalfPlace, Rect, TableLayout } from "../../layout/layout.ts";
import { halvesLayout, type HalfViews, type HalvesOptions } from "../../layout/halves.ts";
import { tallyBox } from "../tally/sphere-tally.ts";

/** The table of the two halves, Player 1's at the left whoever is asked. */
export function bothLayout(width: number, height: number, asked: HalfViews, other: HalfViews, options: HalvesOptions): TableLayout {
  return halvesLayout(width, height, asked.seat < other.seat ? [asked, other] : [other, asked], asked.seat, options);
}

/** Where an active location's tag hangs on the table of both players: the slot's width, reaching down to the foot of what is drawn in it (the card and what peeks out below it, or the shorter avatar). */
export function locationTagRect(layout: TableLayout, slot: "activeLocation" | "secondActiveLocation"): Rect {
  const zone = layout.zones[slot];
  const drawn = layout.slots.filter((one) => one.zone === slot);
  const foot = drawn.length > 0 ? Math.max(...drawn.map((one) => one.y + one.h)) : zone.y + zone.h;
  return { ...zone, h: foot - zone.y };
}

// The break, in Medium's points, that holds the staging tag at the font's own size clear of the cards on both sides.
const TAG_BREAK = 14;

/** Whether the break between the active locations and staging holds the staging tag at full size; in a narrower one it is drawn small (mark-pieces.native.tsx, StagingTag). */
export function fullStagingTag(layout: TableLayout, s: number): boolean {
  const { activeLocation, secondActiveLocation, staging } = layout.zones;
  const last = secondActiveLocation.w > 0 ? secondActiveLocation : activeLocation;
  return layout.halves != null && staging.x - (last.x + last.w) >= TAG_BREAK * s;
}

/** The engagement areas the canvas marks as the enemies' ground: one, or each half's. */
export const engagedZones = (layout: TableLayout): readonly Rect[] => layout.halves?.map((half) => half.zones.engaged) ?? [layout.zones.engaged];

/** Where a half's Sphere totals stand: over its deck, as wide as the column the dial and the piles share. */
export function halfTally(half: HalfPlace, s: number, held: boolean): Rect | null {
  return tallyBox({ ...half.piles.deck, x: half.dial.x }, { ...half.piles.discard, x: half.dial.x, w: half.dial.w + EDGE * s }, half.zones.play.y, s, held);
}
// The room tallyBox keeps for the disc at the corner of a discard pile beside the deck. In a half that pile stands under the deck, so the row may use it.
const EDGE = 12;
