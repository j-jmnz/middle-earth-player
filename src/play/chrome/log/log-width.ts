// The Log's width beside its list of rounds, and the least room it needs for that, in points.
const WIDE = 980;
const WIDE_MIN = 900;

/** The panel's width: the reading frame's, or wide enough for the list of rounds and two columns where the window has that room and height. */
export const logWidth = (frame: number, widest: number, short: boolean, s: number): { width: number; wide: boolean } => (!short && widest >= WIDE_MIN * s ? { width: Math.min(widest, WIDE * s), wide: true } : { width: frame, wide: false });
