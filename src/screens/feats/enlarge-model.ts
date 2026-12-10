// The geometry and the Back rule of the enlarged badge (docs/design-system-feats.md, The enlarged badge). Pure, so a test reads them.

/** The share of the screen's short side the badge fills, and the most it grows to (points): past it the 512 px file would be drawn soft. */
export const ENLARGED_SHARE = 0.86;
export const ENLARGED_MAX = 480;

/** Where the badge stood on the sheet, in window points: its box. */
export type Place = { x: number; y: number; width: number; height: number };

/** The side of the large badge's box, in points, for a room of this size. */
export const enlargedSide = (width: number, height: number): number => Math.round(Math.min(Math.min(width, height) * ENLARGED_SHARE, ENLARGED_MAX));

/** Where the large badge starts: the offset of its centre from its final centre, and its size as a share of the final size. It grows from there to (0, 0) and 1. */
export function startOf(place: Place, final: { cx: number; cy: number; side: number }): { dx: number; dy: number; k: number } {
  return { dx: place.x + place.width / 2 - final.cx, dy: place.y + place.height / 2 - final.cy, k: place.width / final.side };
}

/** What Back, Escape and the reader's escape gesture close: the large badge while it is open, the sheet under it after. */
export const backCloses = (enlarged: boolean): "badge" | "sheet" => (enlarged ? "badge" : "sheet");
