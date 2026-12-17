// The floor and subtraction (docs/architecture.md, Statistics). A cell under FLOOR games is left out of `/totals`, but a parent's total and its children, or the figures of all games and of the verified ones, are
// both published: their difference is the games in the cells left out. These helpers keep that difference at 0 or at FLOOR games or more. Pure; no Worker import.
import { FLOOR } from "./limits.ts";
import type { ScenarioTotals, Slice } from "./totals-types.ts";

/** Whether `rest` games, the part of a whole that a published figure leaves out, may be derived: none, or at least FLOOR. */
export const unnamed = (rest: number): boolean => rest === 0 || rest >= FLOOR;

/**
 * The children of a parent that may be published. A child under FLOOR is left out; so are more of them, the smallest first (the earlier one on a tie), until the games of the children left out are 0 or at least
 * FLOOR, so the parent's total less the shown children names no small group. All of them when nothing else serves. The order of the list is kept.
 */
export function shownChildren<T>(parent: number, children: readonly T[], games: (child: T) => number): T[] {
  const shown = children.map((child, at) => ({ child, at, n: games(child) })).filter((one) => one.n >= FLOOR);
  let rest = parent - shown.reduce((sum, one) => sum + one.n, 0);
  const smallest = [...shown].sort((a, b) => a.n - b.n || b.at - a.at);
  const out = new Set(shown);
  while (!unnamed(rest) && smallest.length > 0) {
    const gone = smallest.shift()!;
    out.delete(gone);
    rest += gone.n;
  }
  return shown.filter((one) => out.has(one)).map((one) => one.child);
}

/** The cells of `mine` (verified games) whose counterpart in `all` (by `key`) has 0 or at least FLOOR more games: the others would name the unverified games of a small cell. */
function apart<T extends { games: number }>(mine: readonly T[], all: readonly T[], key: (cell: T) => string): T[] {
  const there = new Map(all.map((cell) => [key(cell), cell]));
  return mine.filter((cell) => {
    const whole = there.get(key(cell));
    return whole !== undefined && unnamed(whole.games - cell.games);
  });
}

function scenarioApart(mine: ScenarioTotals, all: ScenarioTotals): ScenarioTotals {
  const { heroesDestroyed, minutes, ...rest } = mine;
  const kept = heroesDestroyed && all.heroesDestroyed && unnamed(all.heroesDestroyed.games - heroesDestroyed.games);
  const timed = minutes && all.minutes && unnamed(all.minutes.games - minutes.games);
  return {
    ...rest,
    byDifficulty: apart(mine.byDifficulty, all.byDifficulty, (one) => one.difficulty),
    lossCauses: apart(mine.lossCauses, all.lossCauses, (one) => one.cause),
    enemies: apart(mine.enemies, all.enemies, (one) => one.name),
    lineups: apart(mine.lineups, all.lineups, (one) => one.lineup),
    ...(kept && heroesDestroyed ? { heroesDestroyed } : {}),
    ...(timed && minutes ? { minutes } : {}),
  };
}

/** The slice of the verified games with every cell left out whose unverified games would be 1 to FLOOR - 1: all of it, when the unverified games as a whole are so few. */
export function verifiedApart(all: Slice, verified: Slice, empty: Slice): Slice {
  if (!unnamed(all.games - verified.games)) return empty;
  const scenarios = apart(verified.scenarios, all.scenarios, (one) => one.id).map((one) => {
    const whole = all.scenarios.find((other) => other.id === one.id);
    return whole ? scenarioApart(one, whole) : one;
  });
  return {
    ...verified,
    byMonth: apart(verified.byMonth, all.byMonth, (one) => one.month),
    byDay: apart(verified.byDay ?? [], all.byDay ?? [], (one) => one.day),
    bySeats: apart(verified.bySeats, all.bySeats, (one) => String(one.seats)),
    scenarios,
    heroes: apart(verified.heroes, all.heroes, (one) => one.code).map((hero) => ({ ...hero, bySeats: apart(hero.bySeats, all.heroes.find((other) => other.code === hero.code)?.bySeats ?? [], (one) => String(one.seats)) })),
    lineups: apart(verified.lineups, all.lineups, (one) => one.lineup),
    difficulties: apart(verified.difficulties, all.difficulties, (one) => one.difficulty),
    modeCards: apart(verified.modeCards, all.modeCards, (one) => one.modeCard),
    kinds: apart(verified.kinds ?? [], all.kinds ?? [], (one) => one.kind),
    decks: apart(verified.decks, all.decks, (one) => one.decks),
  };
}
