// The Cards tab's columns in an expanded window (docs/design-system.md, Card pool): the pool, the picked card's detail pane and, in a
// large window with room, the filters docked at the start. Pure, so a test reads it in Node.
import { MIN_MAIN } from "../nav/split-columns";

/** The detail pane's width, the docked filter column's, and the gap between the columns, in logical points. */
export const DETAIL_PANE = 360;
export const FILTER_COLUMN = 280;
export const COLUMN_GAP = 28;

/** Whether the filters dock beside the grid: a large window whose pool keeps its minimum between the two columns. `width` is the row's. */
export function dockedFilters(width: number, large: boolean, s = 1): boolean {
  return large && width - (DETAIL_PANE + FILTER_COLUMN + 2 * COLUMN_GAP) * s >= MIN_MAIN * s;
}
