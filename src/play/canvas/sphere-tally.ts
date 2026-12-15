// Sphere totals (a setting, off by default; user request, 2026-12-15): a row above the shown seat's deck and discard pile with each
// sphere's glyph and the resources on that seat's cards of that sphere, so a player sees what each sphere can pay without telling the
// tokens' ring colours apart (docs/design-system-table.md, Sphere totals). Pure, so a test reads it; sphere-tally.native.tsx draws it.
import { sphereIcon, type IconName } from "../../ui/icon-map.ts";
import type { CardSlot, Rect } from "../layout/layout.ts";

export type TallyEntry = { sphere: string; glyph: IconName; resources: number };

// The order the spheres are listed in: the core set's four, then the others.
const ORDER = ["leadership", "tactics", "spirit", "lore", "fellowship", "baggins", "neutral"];

/** The resources on the play area's faceup cards, summed by sphere, in sphere order; a sphere with none is left out. */
export function sphereTotals(slots: readonly CardSlot[], sphereOf: (code: string) => string | null): TallyEntry[] {
  const totals = new Map<string, number>();
  for (const slot of slots) {
    if (slot.zone !== "play" || slot.kind !== "card" || slot.faceDown || slot.resources <= 0) continue;
    const sphere = sphereOf(slot.code);
    if (sphere && sphereIcon(sphere)) totals.set(sphere, (totals.get(sphere) ?? 0) + slot.resources);
  }
  return [...totals]
    .map(([sphere, resources]) => ({ sphere, glyph: sphereIcon(sphere) as IconName, resources }))
    .sort((a, b) => ORDER.indexOf(a.sphere) - ORDER.indexOf(b.sphere));
}

// The row's tallest and shortest height at Medium: a row shorter than the floor would not read, so it is not drawn.
export const TALLY_H = 16;
const TALLY_MIN = 10;

/**
 * Where the row stands: across the deck and the discard pile, centred in the room between the top of the play row (`playTop`) and the
 * piles' top, at most `TALLY_H` tall. Null when that room is under the floor (a short phone table), so the row never covers a pile or a card.
 */
export function tallyBox(deck: Rect, discard: Rect, playTop: number, s: number): Rect | null {
  const room = deck.y - playTop;
  if (room < TALLY_MIN * s) return null;
  const h = Math.min(room, TALLY_H * s);
  return { x: deck.x, y: playTop + (room - h) / 2, w: discard.x + discard.w - deck.x, h };
}
