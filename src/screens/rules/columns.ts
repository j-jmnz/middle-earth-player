// The math of the three columns of Rules in a large window (docs/design-system.md, Rules): the books and the glossary's letters,
// the entries, and the reading pane. Pure, so a test reads it in Node.
import { PANE_GAP, paneWidths } from "../../ui/size-class";
import { MIN_MAIN } from "../nav/split-columns";

/** The books column's width, in logical points. */
export const BOOKS_COLUMN = 240;

/** The three columns for `width` of room, or null while it is unmeasured or the reading pane would be under `MIN_MAIN`. */
export function rulesColumns(width: number, s: number): { books: number; list: number; main: number; gap: number } | null {
  const books = BOOKS_COLUMN * s;
  const gap = PANE_GAP * s;
  const rest = paneWidths("list-detail", width - books - gap, s);
  return rest.main >= MIN_MAIN * s ? { books, list: rest.side, main: rest.main, gap } : null;
}
