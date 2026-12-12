// How a finished playthrough's carry-over reads in the campaign setup (the words of the cards are campaign/carry-words.ts, shared with the Resolution) (docs/design-system.md, Campaign setup). Pure, so a test reads it.

import type { CarryWords } from "../../campaign/carry-words";
import { wordsNow, type Words } from "../../ui/words";

export { carryWords, continueWords } from "../../campaign/carry-words";

/** The words the carry-over phrases are built from, in the table's language. */
export function carryTable(w: Words = wordsNow()): CarryWords {
  return {
    and: w.carryAnd,
    perPlayerBefore: w.carryPerPlayerBefore,
    perPlayerAfter: w.carryPerPlayerAfter,
    copiesBefore: w.carryCopiesBefore,
    heroes: w.carryHeroes,
    fallenHeroes: w.carryFallenHeroes,
    captives: w.carryCaptives,
    poolCards: w.carryPoolCards,
    enemies: w.carryEnemies,
    penalty: w.carryPenalty,
    penalties: w.carryPenalties,
    emptyLog: w.carryEmptyLog,
  };
}

/** "Two-handed · finished 24 Oct · score 41": what tells two finished playthroughs of one campaign apart. */
export function carrySource(seats: string, finishedAt: number | null, score: number, w: Words = wordsNow()): string {
  const date = finishedAt == null ? null : new Date(finishedAt).toLocaleDateString(w.dateLocale, { day: "numeric", month: "short" });
  return [seats, date ? w.carryFinished(date) : null, w.carryScore(score)].filter((part) => part != null).join(" · ");
}
