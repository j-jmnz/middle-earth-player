// How the table fills a large window on the web and the desktop (docs/design-system-table.md, Wide window). Pure, so a test reads every number.
// The phone's table is laid out for a 1280 x 720 pt window at Medium; a larger window gets the same table drawn larger (the fit factor multiplies the UI
// scale) and, when the factor is above 1 and the window is wider than 16:9, kept to the width of the 16:9 window the fit made (1280 pt times the factor) and centred with the fog at its two
// sides (the side margin, which the table takes as a safe-area inset). A wider block put the command column more than 2 cards from the rows at Medium.

/** The window the table is designed for, in points: up to this size the table fills the window at the Text size alone. */
export const FIT_WIDTH = 1280;
export const FIT_HEIGHT = 720;

/** The most the table is enlarged. */
export const FIT_MAX = 2;

/** The factor moves in steps of one over this, rounded down, so a small resize keeps the value the table's context holds and draws nothing again. */
export const FIT_STEPS = 20;

export type TableFit = {
  /** What multiplies the user's UI scale: 1 when off or when the window earns no enlargement. */
  factor: number;
  /** The fog's width at each side of the block, in points; 0 when the block fills the window. */
  side: number;
};

/** The enlargement a window earns: the more limiting of its width and height against 1280 x 720, rounded down to a step and kept between 1 and 2, so the logical window never falls under 1280 x 720. */
export function fitFactor(width: number, height: number): number {
  const raw = Math.min(width / FIT_WIDTH, height / FIT_HEIGHT);
  const stepped = Math.floor(raw * FIT_STEPS + 1e-9) / FIT_STEPS;
  return Math.min(FIT_MAX, Math.max(1, stepped));
}

/** The fit of a window; `on` is the Settings switch. The Text size is not in it: the table multiplies it by `factor`. */
export function tableFit(width: number, height: number, on: boolean): TableFit {
  const factor = on ? fitFactor(width, height) : 1;
  if (factor <= 1) return { factor: 1, side: 0 };
  return { factor, side: Math.max(0, Math.floor((width - FIT_WIDTH * factor) / 2)) };
}

/** The side margins, both together, from which the log stands in the trailing one (docs/design-system-table.md, Wide window). */
export const LOG_DOCK_MARGINS = 300;
// Kept clear between the docked log and the block on one side and the window's edge on the other.
export const LOG_DOCK_GAP = 8;

/** The docked log's width in the trailing side margin, in points; 0 when the two margins are too narrow for it. */
export function logDockWidth(side: number): number {
  return 2 * side >= LOG_DOCK_MARGINS ? side - 2 * LOG_DOCK_GAP : 0;
}

type Insets = { top: number; right: number; bottom: number; left: number };

/** The safe-area insets the table sees: the window's own, and at each side the fog's margin, so the block stands where the fit puts it. */
export function fitInsets(insets: Insets, fit: TableFit): Insets {
  return { ...insets, left: insets.left + fit.side, right: insets.right + fit.side };
}
