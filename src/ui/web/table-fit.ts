// How the table fills a large window on the web and the desktop (docs/design-system-table.md, Wide window). Pure, so a test reads every number.
// The phone's table is laid out for a 1280 x 720 pt window at Medium; a larger window gets the same table drawn larger (the fit factor multiplies the UI
// scale) and, when the window is wider than 16:9, kept to the width of the 16:9 window the fit made (1280 pt times the factor) and centred with the fog at its two sides (the side
// margin, which the table takes as a safe-area inset). A wider block put the command column more than 2 cards from the rows at Medium.

/** The window the table is designed for, in points: a window up to this size is drawn as it always was. */
export const FIT_WIDTH = 1280;
export const FIT_HEIGHT = 720;

/** The most the table is enlarged. */
export const FIT_MAX = 2;

export type TableFit = {
  /** What multiplies the user's UI scale: 1 when off or when the window is no larger than 1280 x 720. */
  factor: number;
  /** The fog's width at each side of the block, in points; 0 when the block fills the window. */
  side: number;
};

/** The enlargement a window earns: the more limiting of its width and height against 1280 x 720, kept between 1 and 2, so the logical window never falls under 1280 x 720. */
export function fitFactor(width: number, height: number): number {
  return Math.min(FIT_MAX, Math.max(1, Math.min(width / FIT_WIDTH, height / FIT_HEIGHT)));
}

/** The fit of a window; `on` is the Settings switch. The Text size is not in it: the table multiplies it by `factor`. */
export function tableFit(width: number, height: number, on: boolean): TableFit {
  if (!on || (width <= FIT_WIDTH && height <= FIT_HEIGHT)) return { factor: 1, side: 0 };
  const factor = fitFactor(width, height);
  return { factor, side: Math.max(0, Math.floor((width - FIT_WIDTH * factor) / 2)) };
}
