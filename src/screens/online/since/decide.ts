// The decision of Since your last move (docs/architecture.md, Online session, Since your last move): from the last log number shown (read from the device's row), the log and the seat, the sheet's content, or null when nothing was
// missed. Whatever the answer, the number shown moves to the last entry applied, so the same entries are never listed twice (a screen shown again by React Activity, a reload with nothing new). Plain functions with the row
// behind `marks`, so a test reads each one.
import type { Entry, Seat } from "../../../campaign/online/protocol";
import { missedMoves } from "../../../campaign/online";
import type { PlayerIntent } from "../../../play/store/store";
import { sinceLines, type SinceLines } from "./lines";

/** The sheet's content: the other player's name, the lines and the fold, and where the table stood when it was opened. */
export type SinceView = SinceLines & { other: string; kicker: string | null };

/** The row's last number shown: read it, and keep a later one (the row keeps it only forward). */
export type SinceMarks = { read: () => number | null; write: (n: number) => void };

export function decideSince({ marks, entries, seat, applied, words, other, kicker }: { marks: SinceMarks; entries: readonly Entry[]; seat: Seat | null; applied: number; words: (intent: PlayerIntent) => string | null; other: string; kicker: string | null }): SinceView | null {
  const lines = sinceLines(missedMoves(marks.read(), entries, seat), words);
  marks.write(applied);
  return lines ? { ...lines, other, kicker } : null;
}
