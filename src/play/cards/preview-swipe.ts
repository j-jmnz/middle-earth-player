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

/** Whether a move of `d` points that ended at `v` points a second is a whole swipe. */
function farEnough(d: number, v: number, s: number): boolean {
  return Math.abs(d) >= SWIPE_DISTANCE * s || Math.abs(v) >= SWIPE_FLICK * s;
}

/** The card shown after a swipe that moved `dx` points at `vx` points a second, among `count` cards from `at`; `at` when it falls short. */
export function swipeStep(at: number, count: number, dx: number, vx: number, s: number): number {
  if (!farEnough(dx, vx, s) || count <= 1) return at;
  const direction = Math.sign(dx === 0 ? vx : dx);
  return clampStep(at, count, -direction);
}

/** Whether a swipe that moved `dx`, `dy` points and ended at `vy` points a second is a swipe up: more up than sideways, and as far or as fast as a sideways one. */
export function swipedUp(dx: number, dy: number, vy: number, s: number): boolean {
  return dy < 0 && -dy > Math.abs(dx) && (-dy >= SWIPE_DISTANCE * s || -vy >= SWIPE_FLICK * s);
}

/** Where a swipe on the large card ended: how far it moved in points, and its speed in points a second. */
export type SwipeEnd = { dx: number; dy: number; vx: number; vy: number };

/** What the large card offers a swipe: the card shown among those it steps through, whether it is a hand card, whether a swipe up may play it, and whether its words scroll (they take the upward move). */
export type SwipeOffers = { at: number; count: number; hand: boolean; play: boolean; scrolls: boolean };

/** What a swipe does: step `by` cards, play the card, say that a full swipe of a hand card is refused, or nothing. */
export type Swiped = { kind: "step"; by: number } | { kind: "play" } | { kind: "refused" } | null;

/** What the sideways swipe (`across`) or the upward one (`up`) does. Only a hand card takes the upward one or is refused; any other preview only steps. */
export function previewSwipe(way: "across" | "up", end: SwipeEnd, offers: SwipeOffers, s: number): Swiped {
  if (way === "up") {
    if (!offers.hand || offers.scrolls || !swipedUp(end.dx, end.dy, end.vy, s)) return null;
    return offers.play ? { kind: "play" } : { kind: "refused" };
  }
  const by = swipeStep(offers.at, offers.count, end.dx, end.vx, s) - offers.at;
  if (by !== 0) return { kind: "step", by };
  return offers.hand && farEnough(end.dx, end.vx, s) ? { kind: "refused" } : null;
}
