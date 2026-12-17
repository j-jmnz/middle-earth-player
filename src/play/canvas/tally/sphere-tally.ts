// Sphere totals (a setting, off by default; user request, 2026-12-15): a row above the shown seat's deck and discard pile with each
// sphere's glyph and the resources on that seat's cards of that sphere, so a player sees what each sphere can pay without telling the
// tokens' ring colours apart (docs/design-system-table.md, Sphere totals). Pure, so a test reads it; sphere-tally.native.tsx draws it.
import { SPHERE_ORDER, sphereIcon, type IconName } from "../../../ui/icon-map.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";

export type TallyEntry = { sphere: string; glyph: IconName; resources: number };

/** The resources on the play area's faceup cards, summed by sphere, in sphere order; a sphere with none is left out. */
export function sphereTotals(slots: readonly CardSlot[], sphereOf: (code: string) => string | null): TallyEntry[] {
  const totals = new Map<string, TallyEntry>();
  for (const slot of slots) {
    if (slot.zone !== "play" || slot.kind !== "card" || slot.faceDown || slot.resources <= 0) continue;
    const sphere = sphereOf(slot.code);
    const glyph = sphereIcon(sphere);
    if (!sphere || !glyph) continue;
    totals.set(sphere, { sphere, glyph, resources: (totals.get(sphere)?.resources ?? 0) + slot.resources });
  }
  return [...totals.values()].sort((a, b) => SPHERE_ORDER.indexOf(a.sphere) - SPHERE_ORDER.indexOf(b.sphere));
}

// The row's tallest and shortest height at Medium: a row shorter than the floor would not read, so it is not drawn.
export const TALLY_H = 16;
const TALLY_MIN = 10;
// How far in from the discard pile's right edge the row stops, at Medium: clear of the disc at that corner, which rises above the pile
// (the play mark of Elven-light, pile-piece.native.tsx, `cornerDisc`: 8 pt round, 2 pt in from the corner).
const CORNER_CLEAR = 12;

/**
 * Where the row stands: from the deck's left edge to short of the discard pile's corner disc, centred in the room between the top of the
 * play row (`playTop`) and the piles' top, at most `TALLY_H` tall. Null when that room is under the floor (a short phone table), or when
 * an encounter card attached to the deck peeks out in that room (`held`: Iron Shackles, 01105:A:1), so the row never covers a card.
 */
export function tallyBox(deck: Rect, discard: Rect, playTop: number, s: number, held = false): Rect | null {
  const room = deck.y - playTop;
  if (held || room < TALLY_MIN * s) return null;
  const h = Math.min(room, TALLY_H * s);
  return { x: deck.x, y: playTop + (room - h) / 2, w: discard.x + discard.w - CORNER_CLEAR * s - deck.x, h };
}

/**
 * Where each entry of the row starts, given each one's width: centred in the strip when the row fits, else from the strip's left end
 * (less `end`) and drawn at `scale` about that start, so a row wider than the strip (four spheres with two-digit totals on a narrow
 * column) shrinks to fit and never runs past it.
 */
export function tallyRow(widths: readonly number[], box: Rect, gap: number, end: number): { lefts: number[]; scale: number } {
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
  const room = box.w - 2 * end;
  const scale = total > room ? room / total : 1;
  const lefts: number[] = [];
  let x = scale < 1 ? box.x + end : box.x + (box.w - total) / 2;
  for (const width of widths) {
    lefts.push(x);
    x += width + gap;
  }
  return { lefts, scale };
}
