// The play area in the Avatars look (docs/plans/avatar-table-view.md, The layout; docs/design-system-table.md, Spacing and the play area's rows): heroes first with a wider
// gap after the last one, then the allies and the rest, each avatar's footprint its frame's box and never narrower than its strip. A crowded area takes these steps in order, each
// only when the one before is not enough: wrap to more rows (as many as the band is tall for), take the small strip, shrink to the tap floor, close the gap between the rows to a
// hair, then overlap in one row, the last step the Cards look's play area has too (it has no fold stack). The heroes never overlap each other, and an allied piece that a
// neighbour covers draws no strip, badge or mark, so no number prints over another. Pure, beside play-area.ts, whose rules stay as they are.
import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import { avatarSlot, choices, HERO_GAP, measureOf, pieceRect, rowAt, type AvatarRow, type AvatarSpec, type StripChoice } from "./avatar-rows.ts";
import { cardRect, deepestUnder, placeUnder, rowXs, slotOf, type Metrics } from "./slots.ts";
import { wrapRows } from "./table-spacing.ts";

/** The play area's avatars: the choice that fit, its rows and the gap between them, how tall they are, and whether they overlap in one row (the last step). */
export type AvatarPlan = { row: AvatarRow; rows: readonly (readonly ZoneEntry[])[]; rowGap: number; h: number; overlapped: boolean };

// The gap between rows once the rows have no room for the gap of the table's rhythm: the pieces of two rows still do not touch.
const TIGHT_ROWS = 2;

// The room each entry takes: its footprint, and the extra gap after the last hero while another card follows it.
function widthsOf(entries: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number[] {
  return entries.map((entry, at) => {
    const here = measureOf(row, entry.card);
    const next = entries[at + 1];
    const heroEnds = here.piece?.kind === "hero" && next != null && measureOf(row, next.card).piece?.kind !== "hero";
    return here.w + (heroEnds ? HERO_GAP * m.gap : 0);
  });
}

// How deep a row is: its tallest piece and the attachments peeking out under it.
function depthOf(rowEntries: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number {
  const tallest = Math.max(0, ...rowEntries.map((entry) => measureOf(row, entry.card).h));
  return tallest + m.peek * deepestUnder(rowEntries, row.of);
}

function heightOf(rows: readonly (readonly ZoneEntry[])[], row: AvatarRow, m: Metrics, rowGap: number): number {
  return rows.reduce((sum, entries) => sum + depthOf(entries, row, m), 0) + rowGap * Math.max(0, rows.length - 1);
}

/**
 * The play area's avatars in a band `band` tall (its own row's room, `oneRow`, plus the spare under it) across `width`: the first choice whose wrapped rows fit the band, else one
 * row of the floor's choice, overlapped. A row that holds one row only is that choice's single row.
 */
export function avatarPlayPlan(entries: readonly ZoneEntry[], width: number, spec: AvatarSpec, oneRow: number, band: number, m: Metrics): AvatarPlan {
  const all = choices(spec.unit, spec.s);
  for (const rowGap of [m.gap, Math.min(m.gap, TIGHT_ROWS * spec.s)]) {
    for (const choice of all) {
      const row = rowAt(spec, choice);
      const rows = wrapRows(widthsOf(entries, row, m), width, m.gap).map((indices) => indices.map((at) => entries[at] as ZoneEntry));
      const h = heightOf(rows, row, m, rowGap);
      if (h <= band + 1e-9) return { row, rows, rowGap, h: Math.max(oneRow, h), overlapped: false };
    }
  }
  // Overlap as few allies as the band allows: as many rows as it holds, of the same number of pieces, each squeezed only as far as its row needs.
  const last = rowAt(spec, all[all.length - 1] as StripChoice);
  const rowGap = Math.min(m.gap, TIGHT_ROWS * spec.s);
  const natural = wrapRows(widthsOf(entries, last, m), width, m.gap).length;
  for (let count = natural - 1; count >= 2; count -= 1) {
    const size = Math.ceil(entries.length / count);
    const rows = Array.from({ length: Math.ceil(entries.length / size) }, (_, at) => entries.slice(at * size, (at + 1) * size));
    const h = heightOf(rows, last, m, rowGap);
    if (h <= band + 1e-9) return { row: last, rows, rowGap, h: Math.max(oneRow, h), overlapped: true };
  }
  return { row: last, rows: [entries], rowGap, h: oneRow, overlapped: true };
}

// Whether the next piece (at `next`) stands over this one, which starts at `left` and takes `width`.
const covers = (next: number | undefined, left: number, width: number): boolean => next != null && next < left + width - 1e-9;

// The left edges of an overlapped row: the heroes side by side, never over each other, then the rest squeezed into what is left of the row.
function overlapXs(entries: readonly ZoneEntry[], widths: readonly number[], row: AvatarRow, area: Rect, m: Metrics): number[] {
  const heroes = entries.filter((entry) => measureOf(row, entry.card).piece?.kind === "hero").length;
  const first = rowXs(widths.slice(0, heroes), area.x, area.w, m.gap);
  const end = heroes === 0 ? area.x : (first[heroes - 1] ?? area.x) + (widths[heroes - 1] ?? 0) + m.gap;
  return [...first, ...rowXs(widths.slice(heroes), end, Math.max(0, area.x + area.w - end), m.gap)];
}

/** The play area, row under row, each row's pieces centred on its tallest; a row that does not fit (the overlapped last step) overlaps its cards as staging does. */
export function placeAvatarPlay(plan: AvatarPlan, area: Rect, out: CardSlot[], m: Metrics): void {
  let y = area.y;
  for (const entries of plan.rows) {
    const tallest = Math.max(0, ...entries.map((entry) => measureOf(plan.row, entry.card).h));
    const widths = widthsOf(entries, plan.row, m);
    const xs = plan.overlapped ? overlapXs(entries, widths, plan.row, area, m) : rowXs(widths, area.x, area.w, m.gap);
    entries.forEach((entry, at) => {
      const here = measureOf(plan.row, entry.card);
      const left = xs[at] ?? area.x;
      const rect = here.piece ? pieceRect(here.piece, left, y, tallest) : cardRect(entry.card, left, y, plan.row.card);
      placeUnder(entry, "play", rect, out, [], m.peek, here.piece != null);
      // A committed character stands a step higher, sent toward the quest.
      const lift = entry.card.committed ? -m.peek / 2 : 0;
      const slot = slotOf(entry.card, "play", "card", { ...rect, y: rect.y + lift });
      const covered = plan.overlapped && here.piece != null && covers(xs[at + 1], left, widths[at] ?? 0);
      out.push(here.piece ? { ...avatarSlot(slot, here.piece), ...(covered ? { covered: true as const } : {}) } : slot);
    });
    y += depthOf(entries, plan.row, m) + plan.rowGap;
  }
}
