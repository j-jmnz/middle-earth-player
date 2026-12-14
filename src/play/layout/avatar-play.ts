// The play area in the Avatars look (docs/plans/avatar-table-view.md, The layout; docs/design-system-table.md, Spacing and the play area's rows): heroes first with a wider
// gap after the last one, then the allies and the rest, each avatar's footprint its frame's box and never narrower than its strip. A crowded area takes these steps in order, each
// only when the one before is not enough: wrap to more rows (as many as the band is tall for), take the small strip, shrink to the tap floor, then overlap in one row, the
// last step the Cards look's play area has too (it has no fold stack). Pure, beside play-area.ts, whose rules stay as they are.
import { isExhausted } from "../../rules/core/state.ts";

import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import type { AvatarSpec } from "./avatar-place.ts";
import { avatarSlot, choices, HERO_GAP, measure, pieceRect, type AvatarRow, type StripChoice } from "./avatar-rows.ts";
import { cardRect, deepestUnder, placeUnder, rowXs, slotOf, type Metrics } from "./slots.ts";
import { wrapRows } from "./table-spacing.ts";

/** The play area's avatars: the choice that fit, its rows, how tall they are, and whether they overlap in one row (the last step). */
export type AvatarPlan = { row: AvatarRow; rows: readonly (readonly ZoneEntry[])[]; h: number; overlapped: boolean };

const rowAt = (spec: AvatarSpec, choice: StripChoice): AvatarRow => ({ of: spec.of, choice, card: spec.card, rowH: spec.rowH, s: spec.s });

// The room each entry takes: its footprint, and the extra gap after the last hero while another card follows it.
function widthsOf(entries: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number[] {
  return entries.map((entry, at) => {
    const here = measure(row, entry.card, isExhausted(entry.card));
    const next = entries[at + 1];
    const heroEnds = here.piece?.kind === "hero" && next != null && measure(row, next.card, isExhausted(next.card)).piece?.kind !== "hero";
    return here.w + (heroEnds ? HERO_GAP * m.gap : 0);
  });
}

// How deep a row is: its tallest piece and the attachments peeking out under it.
function depthOf(rowEntries: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number {
  const tallest = Math.max(0, ...rowEntries.map((entry) => measure(row, entry.card, isExhausted(entry.card)).h));
  return tallest + m.peek * deepestUnder(rowEntries, row.of);
}

function heightOf(rows: readonly (readonly ZoneEntry[])[], row: AvatarRow, m: Metrics): number {
  return rows.reduce((sum, entries) => sum + depthOf(entries, row, m), 0) + m.gap * Math.max(0, rows.length - 1);
}

/**
 * The play area's avatars in a band `band` tall (its own row's room, `oneRow`, plus the spare under it) across `width`: the first choice whose wrapped rows fit the band, else one
 * row of the floor's choice, overlapped. A row that holds one row only is that choice's single row.
 */
export function avatarPlayPlan(entries: readonly ZoneEntry[], width: number, spec: AvatarSpec, oneRow: number, band: number, m: Metrics): AvatarPlan {
  const all = choices(spec.unit, spec.s);
  for (const choice of all) {
    const row = rowAt(spec, choice);
    const rows = wrapRows(widthsOf(entries, row, m), width, m.gap).map((indices) => indices.map((at) => entries[at] as ZoneEntry));
    const h = heightOf(rows, row, m);
    if (h <= band + 1e-9) return { row, rows, h: Math.max(oneRow, h), overlapped: false };
  }
  const last = rowAt(spec, all[all.length - 1] as StripChoice);
  return { row: last, rows: [entries], h: oneRow, overlapped: true };
}

/** The play area, row under row, each row's pieces centred on its tallest; a row that does not fit (the overlapped last step) overlaps its cards as staging does. */
export function placeAvatarPlay(plan: AvatarPlan, area: Rect, out: CardSlot[], m: Metrics): void {
  let y = area.y;
  for (const entries of plan.rows) {
    const tallest = Math.max(0, ...entries.map((entry) => measure(plan.row, entry.card, isExhausted(entry.card)).h));
    const xs = rowXs(widthsOf(entries, plan.row, m), area.x, area.w, m.gap);
    entries.forEach((entry, at) => {
      const here = measure(plan.row, entry.card, isExhausted(entry.card));
      const left = xs[at] ?? area.x;
      const rect = here.piece ? pieceRect(here.piece, left, y, tallest) : cardRect(entry.card, left, y, plan.row.card);
      placeUnder(entry, "play", rect, out, [], m.peek, here.piece != null);
      // A committed character stands a step higher, sent toward the quest.
      const lift = entry.card.committed ? -m.peek / 2 : 0;
      const slot = slotOf(entry.card, "play", "card", { ...rect, y: rect.y + lift });
      out.push(here.piece ? avatarSlot(slot, here.piece) : slot);
    });
    y += depthOf(entries, plan.row, m) + m.gap;
  }
}
