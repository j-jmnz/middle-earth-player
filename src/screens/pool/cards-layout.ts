// The Cards tab's columns in an expanded window (docs/design-system.md, Card pool): the pool, the picked card's detail pane and, in a
// large window with room, the filters docked at the start. Pure, so a test reads it in Node.
import { poolColumns } from "./grid";

/** The detail pane's width, the docked filter column's, and the gap between the columns, in logical points. */
export const DETAIL_PANE = 360;
export const FILTER_COLUMN = 280;
export const COLUMN_GAP = 28;

// The fewest columns the grid keeps beside docked filters: what a 1280 window shows without them, so a wider window never shows fewer cards than that.
export const DOCKED_COLUMNS = 5;

/** Whether the filters dock beside the grid: a large window whose grid keeps DOCKED_COLUMNS between the two columns. `width` is the row's. */
export function dockedFilters(width: number, large: boolean, s = 1): boolean {
  return large && poolColumns(width - (DETAIL_PANE + FILTER_COLUMN + 2 * COLUMN_GAP) * s, false, s) >= DOCKED_COLUMNS;
}
