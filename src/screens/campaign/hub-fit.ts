// How tall the current run's paintings are in a compact window (docs/design-system.md, Campaigns (campaign list)): their usual height
// where the hero's primary still ends above the dock, less in a window too short for that. Numbers are Medium's points; `tall` is the
// window's height over the UI scale.

/** What stands above and under the paintings: the head on two rows, the title's two lines, the next stop's name on one, Resume, and the gaps between them. */
const AROUND = 338;
/** The title's and the next stop's size and line, and the lines of each that AROUND counts. */
const TITLE = { size: 38, line: 40, counted: 2 };
const NEXT = { size: 24, line: 28, counted: 1 };
const OVERLINE = 16;
/** The widest a Marcellus SC letter runs on average over a name's line, in ems: rounded up, so a line is never missed. */
const LETTER = 0.58;
/** The dock, and the least gap between it and the primary over it. */
const DOCK = 68;
const CLEAR = 10;
/** The gap between two seats' rows. */
export const ROW_GAP = 14;
/** The least a painting keeps: its marks and a dense name on two lines. */
const LEAST = 58;
/** The least height that holds the large name on two lines over its sphere and Saga only, each on a row; a shorter painting takes the dense name. */
export const LARGE_NAME = 92;

/** The drop of the hero's words over its scene: less in a short or scaled window, so the primary under them stays on the first screen. */
export function heroDrop(tall: number): number {
  return Math.min(170, Math.max(60, tall - 700));
}

/** How many lines `text` takes at `size` in `room`, broken between its words as the screen breaks it: an estimate from the letters. */
export function wordLines(text: string, size: number, room: number): number {
  const fits = Math.max(1, Math.floor(room / (size * LETTER)));
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const next = used === 0 ? word.length : used + 1 + word.length;
    if (used > 0 && next > fits) lines += 1;
    used = used > 0 && next > fits ? word.length : next;
  }
  return lines;
}

/** The height the words around the paintings take past what AROUND counts: a line over the title, a third line of it, a second one of the next stop. */
export function extraLines({ title, next = "", overline = false, room }: { title: string; next?: string; overline?: boolean; room: number }): number {
  const past = (text: string, { size, line, counted }: typeof TITLE) => Math.max(0, wordLines(text, size, room) - counted) * line;
  return (overline ? OVERLINE : 0) + past(title, TITLE) + past(next, NEXT);
}

/**
 * A painting's height with `rows` seats: `usual`, or its even share of the room left when the primary must end above the dock.
 * `inset` is the phone's own room at the top and the foot, `extra` the lines AROUND does not count (`extraLines`).
 */
export function paintingHeight({ tall, rows, usual, inset = 0, extra = 0 }: { tall: number; rows: number; usual: number; inset?: number; extra?: number }): number {
  if (rows <= 0) return usual;
  const room = tall - inset - extra - AROUND - DOCK - CLEAR - heroDrop(tall) - ROW_GAP * (rows - 1);
  return Math.max(LEAST, Math.min(usual, Math.floor(room / rows)));
}
