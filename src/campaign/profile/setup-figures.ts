// The win rate by difficulty, by mode card and for pre-built decks against the player's own (docs/design-system.md, Profile),
// from the `setup` a run kept. A run with no setup is left out. A game is pre-built when every seat dealt a pre-built deck unchanged and
// the player's own when no seat did; a mix, or a seat whose `prebuilt` the build could not tell (null), is left out of that split.
import { ownSeats } from "../run-facts/run-setup.ts";
import { MODE_CARD_NAME } from "../xp.ts";

import { bump, type ReadRun } from "./run.ts";
import { tally, type Tally } from "./tally.ts";

export type SetupFigures = {
  byDifficulty: (Tally & { difficulty: string })[];
  byModeCard: (Tally & { modeCard: string })[];
  /** Pre-built decks and the player's own, each only when a game was played with it. */
  byDeck: (Tally & { prebuilt: boolean })[];
};

const DIFFICULTY_ORDER = ["Easy", "Normal", "Nightmare"];

export function setupFiguresOf(runs: readonly ReadRun[]): SetupFigures {
  const difficulty = new Map<string, { games: number; wins: number }>();
  const modes = new Map<string, { games: number; wins: number }>();
  const decks = new Map<string, { games: number; wins: number }>();
  for (const { run, setup } of runs) {
    if (!setup) continue;
    const won = run.result === "won";
    bump(difficulty, setup.difficulty, won);
    if (setup.modeCard) bump(modes, MODE_CARD_NAME[setup.modeCard], won);
    const flags = ownSeats(setup.seats, setup).map((seat) => seat.prebuilt);
    if (flags.length > 0 && flags.every((flag) => flag === true)) bump(decks, "prebuilt", won);
    else if (flags.length > 0 && flags.every((flag) => flag === false)) bump(decks, "own", won);
  }
  return {
    byDifficulty: [...difficulty].map(([name, count]) => ({ difficulty: name, ...tally(count.games, count.wins) })).sort((a, b) => DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty)),
    byModeCard: [...modes].map(([name, count]) => ({ modeCard: name, ...tally(count.games, count.wins) })).sort((a, b) => a.modeCard.localeCompare(b.modeCard)),
    byDeck: [...decks].map(([key, count]) => ({ prebuilt: key === "prebuilt", ...tally(count.games, count.wins) })).sort((a, b) => Number(b.prebuilt) - Number(a.prebuilt)),
  };
}
