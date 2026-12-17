// The hero pairs that win most often together (docs/design-system.md, Profile). A pair is two heroes dealt in the same
// game, in one seat or two (a two-handed game counts the heroes of both seats), counted once for a game.
import { ownSeats } from "../run-facts/run-setup.ts";
import { bump, type Count, type ReadRun } from "./run.ts";
import { tally, type Tally } from "./tally.ts";

export const PAIR_MIN_GAMES = 3;
export const PAIR_LIMIT = 5;

export type PairFigures = Tally & { heroes: [string, string] };

export function pairsOf(runs: readonly ReadRun[]): PairFigures[] {
  const pairs = new Map<string, Count>();
  for (const { run, setup } of runs) {
    const codes = [...new Set(ownSeats(Array.isArray(run.heroes) ? run.heroes : [], setup).flatMap((seat) => (Array.isArray(seat) ? seat.filter((code): code is string => typeof code === "string") : [])))].sort();
    for (let i = 0; i < codes.length; i += 1) {
      for (let j = i + 1; j < codes.length; j += 1) bump(pairs, `${codes[i]}|${codes[j]}`, run.result === "won");
    }
  }
  return [...pairs]
    .filter(([, count]) => count.games >= PAIR_MIN_GAMES)
    .map(([key, count]) => ({ heroes: key.split("|") as [string, string], ...tally(count.games, count.wins) }))
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0) || b.games - a.games || a.heroes.join("|").localeCompare(b.heroes.join("|")))
    .slice(0, PAIR_LIMIT);
}
