// How a grid of feat cells fits its column (docs/design-system-feats.md, A family's page, Wide screens): the size class gives the most columns and the largest seat (a phone 3 and 92, a medium window 4 and
// 108, an expanded one 5 and 120), and the column's measured width can lower both, so a narrow phone or a narrow pane keeps whole cells. Pure, so a test reads it; widths are logical points at Medium.
import type { SizeClass } from "../../ui/size-class";

export type GridFit = { columns: number; seat: number; name: number; rowGap: number };

/** The gap between two cells of a line. */
export const CELL_GAP = 8;
/** The narrowest a cell may get before a line drops a column; never fewer than three. */
const MIN_CELL = 112;
/** The smallest seat, for a phone under 320 points wide. */
const MIN_SEAT = 64;
/** Room a seat leaves in its cell, for its ring and check. */
const SEAT_ROOM = 8;

const SPECS: Readonly<Record<SizeClass, { columns: number; seat: number; name: number; rowGap: number }>> = {
  compact: { columns: 3, seat: 92, name: 12, rowGap: 14 },
  medium: { columns: 4, seat: 108, name: 13, rowGap: 18 },
  expanded: { columns: 5, seat: 120, name: 14, rowGap: 24 },
};

/** The grid for a column `width` wide in the size class `size`; a width of 0 (not measured yet) takes the class's own numbers. */
export function gridFit(width: number, size: SizeClass): GridFit {
  const spec = SPECS[size];
  if (width <= 0) return spec;
  const fits = Math.floor((width + CELL_GAP) / (MIN_CELL + CELL_GAP));
  const columns = Math.max(3, Math.min(spec.columns, fits));
  const cell = (width - CELL_GAP * (columns - 1)) / columns;
  return { ...spec, columns, seat: Math.max(MIN_SEAT, Math.min(spec.seat, Math.floor(cell - SEAT_ROOM))) };
}
