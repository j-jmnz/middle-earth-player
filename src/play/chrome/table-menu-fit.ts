// How many columns the table menu's rows stand in (docs/design-system-table.md, Table menu). Worked out from the rows before they are drawn, so nothing is measured
// and nothing moves. Pure.

export type MenuRoom = {
  /** Whether the window is a small phone's, whose menu always takes two columns. */
  small: boolean;
  /** The phone's own text size. */
  fontScale: number;
  rows: number;
  /** The points one row, the space before Leave the table, the frame's inner padding and the heading line (0 with none) take. */
  row: number;
  gap: number;
  pad: number;
  heading: number;
  /** The most the frame may stand. */
  maxHeight: number;
};

// Past this text size a half row cuts its words, so the menu keeps one column and scrolls.
const LARGEST_TEXT = 1.2;

export function menuInTwoColumns({ small, fontScale, rows, row, gap, pad, heading, maxHeight }: MenuRoom): boolean {
  if (fontScale > LARGEST_TEXT) return false;
  return small || 2 * pad + heading + rows * row + gap > maxHeight;
}
