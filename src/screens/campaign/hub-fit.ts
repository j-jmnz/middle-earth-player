// How tall the current run's paintings are in a compact window and in a low one, a phone or a handheld on its side (docs/design-system.md, Campaigns (campaign list)): their usual height
// where the hero's primary still ends above the dock, less in a window too short for that. Numbers are Medium's points; `tall` is the
// window's height over the UI scale.
import { PAGE_INSET, RAIL, READABLE, type SizeClass } from "../../ui/size-class.ts";
import { SIDE_PANE, sideSplit } from "../nav/split-columns.ts";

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

/** Under this height a window past compact is low: a 1080p handheld's 540 screen points at Small (617) are, and with two seats the tall hero's primary would end under its foot. */
const LOW_WINDOW = 620;

/** Whether the hero is a low one: a phone or a handheld on its side, or a tablet's or a browser's window as low as one. */
export function isLowHero(size: SizeClass, tall: number): boolean {
  return size !== "compact" && tall < LOW_WINDOW;
}

/** The drop of a low hero's words: they start right under the head in a short window, where the primary under them needs the height, and lower as it grows. */
export function lowDrop(tall: number): number {
  return Math.min(96, Math.max(8, tall - 540));
}

/** What stands around a low hero's paintings besides the drop: the head, one line of the title at 38, the next stop's name, Resume, and the gaps. */
const LOW_AROUND = 284;

/** The room a low hero's title has in a window `width` wide: beside the rail, the hero's column where the other journeys can stand beside it, else a reading column. */
export function lowTitleRoom(size: SizeClass, width: number): number {
  const page = width - RAIL - 2 * PAGE_INSET;
  const split = size === "expanded" ? sideSplit(page, 1, SIDE_PANE) : null;
  return split ? split.main : Math.min(page, READABLE);
}

/** The least a low hero's painting keeps: its marks and a dense name on one line, since its tiles are wide. */
const LOW_LEAST = 46;
/** The points the gaps around them give up before the paintings are left out. */
const LOW_SLACK = 38;

/** The height a low hero's title takes past its one line, `room` wide: a line over it, and its lines after the first. */
export function lowTitleExtra({ title, overline = false, room }: { title: string; overline?: boolean; room: number }): number {
  return (overline ? OVERLINE : 0) + (wordLines(title, TITLE.size, room) - 1) * TITLE.line;
}

/** A low hero's painting's height with `rows` seats: `usual`, or its even share of the room left when the primary must end on the first screen; 0, no paintings, where the least ones do not fit. */
export function lowPaintingHeight({ tall, rows, usual, inset = 0, extra = 0 }: { tall: number; rows: number; usual: number; inset?: number; extra?: number }): number {
  if (rows <= 0) return usual;
  const room = tall - inset - extra - LOW_AROUND - lowDrop(tall) - ROW_GAP * (rows - 1);
  if (rows * LOW_LEAST > room + LOW_SLACK) return 0;
  return Math.max(LOW_LEAST, Math.min(usual, Math.floor(room / rows)));
}
