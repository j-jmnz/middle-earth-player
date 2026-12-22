// The width of the table's command column (the dock, at the right of the canvas), pure so a test reads it. At Medium it is 30% of the
// screen between 210 and 280 pt; at another UI scale (docs/design-system.md, Settings) the share is worked out in logical
// points and drawn at `scale`, so a bigger scale gets a bigger column, which holds its larger words. On a small phone (`small`, isSmallTable)
// it is 28% of the screen, so the cards have the rest, and never narrower than that share of the smallest phone (568 pt) at Small, so a larger
// UI scale keeps room for its words.
const SMALL_LEAST = 182;

export function commandWidth(screenWidth: number, scale = 1, small = false): number {
  if (small) return Math.round(Math.min(280 * scale, Math.max(SMALL_LEAST * scale, screenWidth * 0.28)));
  return Math.round(Math.min(280, Math.max(210, (screenWidth / scale) * 0.3)) * scale);
}
