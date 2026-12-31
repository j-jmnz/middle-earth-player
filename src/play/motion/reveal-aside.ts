// Where the views beside a revealed card shown large stand (docs/design-system-table.md, Motion, Reveal; motion/reveal-panel.tsx): the panel of a card
// that waits for a tap (its When Revealed, what it did, Continue and Stop holding) and the Hold each card button of a run that moves on by itself. They
// stand 12 pt beside the card as drawn large, on its right, or on its left when the right leaves less room than they need, and never over the command
// column (the canvas's `width` stops before it). Vertically they keep to the band above the hand, centred on it. Pure, so a test reads it.

/** The views' box: its left edge, its width, and the band it is centred in (top and bottom, canvas points). */
export type Aside = { x: number; width: number; top: number; bottom: number };

/**
 * The box beside a card drawn `card.w` wide, centred on `card.x`, on a canvas `width` wide whose hand starts at `handTop`; `want` is the width the views
 * would take and `least` the narrowest they read well at (both scaled points), `s` the UI scale. `top` is where the band starts: under the shared row where the dock stands at its end (layout/halves.ts).
 */
export function asideOf(card: { x: number; w: number }, width: number, handTop: number, want: number, least: number, s: number, top = 0): Aside {
  const gap = 12 * s;
  const edge = 8 * s;
  const rightX = card.x + card.w / 2 + gap;
  const right = width - edge - rightX;
  const left = card.x - card.w / 2 - gap - edge;
  const onRight = right >= Math.min(want, least) || right >= left;
  const room = Math.max(0, onRight ? right : left);
  const w = Math.min(want, room);
  return { x: onRight ? rightX : card.x - card.w / 2 - gap - w, width: w, top: top + edge, bottom: Math.max(top + edge * 2, handTop - edge) };
}

/** How much lower the Stop holding line stands so its top hit slop (`slop`) does not reach over the `gap` above it into the Continue. */
export function stopHoldingClear(slop: number, gap: number): number {
  return Math.max(0, slop - gap);
}
