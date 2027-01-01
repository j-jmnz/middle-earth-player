// The card preview's swipes (card-preview.tsx; docs/design-system-table.md, Gestures): a swipe to the left shows the next card
// (of the hand, or of those with it), to the right the one before, one card a swipe and never past either end; on a hand card a swipe up
// does what a tap on it does at the table (user request, issue #786). Pure, so a test reads it.

// How far a finger moves sideways before the swipe counts, and the flick speed that counts without the distance, in points (times
// the UI scale).
export const SWIPE_DISTANCE = 48;
export const SWIPE_FLICK = 600;

/** The card `by` places from `at` among `count` cards, never past either end (a swipe, and the screen reader's adjust). */
export function clampStep(at: number, count: number, by: number): number {
  return Math.min(count - 1, Math.max(0, at + by));
}

/** The card shown after a swipe that moved `dx` points at `vx` points a second, among `count` cards from `at`; `at` when it falls short. */
export function swipeStep(at: number, count: number, dx: number, vx: number, s: number): number {
  const far = Math.abs(dx) >= SWIPE_DISTANCE * s || Math.abs(vx) >= SWIPE_FLICK * s;
  if (!far || count <= 1) return at;
  const direction = Math.sign(dx === 0 ? vx : dx);
  return clampStep(at, count, -direction);
}

/** Whether a swipe that moved `dx`, `dy` points and ended at `vy` points a second is a swipe up: more up than sideways, and as far or as fast as a sideways one. */
export function swipedUp(dx: number, dy: number, vy: number, s: number): boolean {
  return dy < 0 && -dy > Math.abs(dx) && (-dy >= SWIPE_DISTANCE * s || -vy >= SWIPE_FLICK * s);
}

/** Where a swipe on the large card ended: how far it moved in points, and its speed in points a second. */
export type SwipeEnd = { dx: number; dy: number; vx: number; vy: number };

/** What the large card offers a swipe: the card shown among those it steps through, whether a swipe up may play it, and whether its words scroll (they take the upward move). */
export type SwipeOffers = { at: number; count: number; play: boolean; scrolls: boolean };

/** What a swipe on the large card does: step `by` cards, play the card, or nothing. */
export function previewSwipe(end: SwipeEnd, offers: SwipeOffers, s: number): { kind: "step"; by: number } | { kind: "play" } | null {
  if (swipedUp(end.dx, end.dy, end.vy, s)) return offers.play && !offers.scrolls ? { kind: "play" } : null;
  const by = swipeStep(offers.at, offers.count, end.dx, end.vx, s) - offers.at;
  return by === 0 ? null : { kind: "step", by };
}
