// The lines of Since your last move (docs/design-system.md, Online play, Since your last move): the other player's missed moves in the table's words, oldest first, at most `MOST_LINES`; the older ones are counted so the sheet can fold them into one line. A move
// the table has no words for (an automatic answer, an intent that reads as "Your last choice") is left out, as the cue's line leaves it out. Pure.
import type { OtherMove } from "../../../campaign/online";
import type { PlayerIntent } from "../../../play/store/store";

/** The most moves the sheet lists; the rest fold into "and N earlier moves". */
export const MOST_LINES = 8;

export type SinceLine = { n: number; text: string };
export type SinceLines = { earlier: number; lines: readonly SinceLine[] };

/** The sheet's lines for `moves`, worded by `words`, or null when none has words (the sheet does not show). */
export function sinceLines(moves: readonly OtherMove[], words: (intent: PlayerIntent) => string | null): SinceLines | null {
  const said = moves.flatMap((move) => {
    const text = words(move.intent);
    return text === null ? [] : [{ n: move.n, text }];
  });
  if (said.length === 0) return null;
  const earlier = Math.max(0, said.length - MOST_LINES);
  return { earlier, lines: said.slice(earlier) };
}
