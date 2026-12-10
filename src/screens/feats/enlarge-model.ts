// The geometry and the Back rule of the enlarged badge (docs/design-system-feats.md, The enlarged badge). Pure, so a test reads them.
import { ITEM_RADIUS } from "../../ui/radius";

/** The share of the screen's short side the badge fills, and the most it grows to (points): past it the 512 px file would be drawn soft. */
export const ENLARGED_SHARE = 0.86;
export const ENLARGED_MAX = 480;

/** Where the badge stood on the sheet, in window points: its box. */
export type Place = { x: number; y: number; width: number; height: number };

/** The box of a badge on a cell, where the item radius belongs to it (docs/design-system-feats.md, The picture and its seat). */
const CELL_BOX = 72;

/** The seat's corner for a badge drawn `size` points wide: the item radius of a cell's seat, scaled with the size. */
export const seatRadius = (size: number): number => (ITEM_RADIUS * size) / CELL_BOX;

/** The room under the large badge for the feat's name and its state, in points at Medium: the gap, a title line, the gap inside and a label line. */
export const NAME_BLOCK = 14 + 24 + 2 + 17;

/**
 * The side of the large badge's box, in points, for a room of this size. `below` is what the name and the state take under the badge, taken off the height first, so they never reach the bottom edge (a phone on its
 * side).
 */
export const enlargedSide = (width: number, height: number, below = 0): number => Math.round(Math.min(Math.min(width, height - below) * ENLARGED_SHARE, ENLARGED_MAX));

/** Where the large badge starts: the offset of its centre from its final centre, and its size as a share of the final size. It grows from there to (0, 0) and 1. */
export function startOf(place: Place, final: { cx: number; cy: number; side: number }): { dx: number; dy: number; k: number } {
  return { dx: place.x + place.width / 2 - final.cx, dy: place.y + place.height / 2 - final.cy, k: place.width / final.side };
}

/** The badge's style at `progress` of its grow (a spring may pass 1): from the start offset and size to the centre at full size, or a fade only with reduced motion. Runs on the animation thread. */
export function badgeAt(progress: number, start: { dx: number; dy: number; k: number }, ready: boolean, reduced: boolean) {
  "worklet";
  const p = Math.min(1.2, Math.max(0, progress));
  if (reduced) return { opacity: Math.min(1, p) };
  if (!ready) return { opacity: 0 };
  return { opacity: 1, transform: [{ translateX: start.dx * (1 - p) }, { translateY: start.dy * (1 - p) }, { scale: start.k + (1 - start.k) * p }] };
}

/** What Back, Escape and the reader's escape gesture close: the large badge while it is open, the sheet under it after. */
export const backCloses = (enlarged: boolean): "badge" | "sheet" => (enlarged ? "badge" : "sheet");

/** Whether the end of the close animation tells the sheet: only a run that finished, and only while the large badge is still mounted. */
export const notifiesClose = (finished: boolean, mounted: boolean): boolean => finished && mounted;
