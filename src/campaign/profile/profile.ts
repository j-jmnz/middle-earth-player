// The profile: what a device's own runs say about the player (docs/design-system.md, Profile). A pure fold over
// run rows, with no request and nothing stored. It reads only the columns of `ProfileRun`; a field a back-filled run could not
// know is null and is left out of the figure it would feed, never counted as 0. Wins and rate are the run's stored result.
import { ownSeats, readRunSetup } from "../run-facts/run-setup.ts";
import { endingsOf, type Endings } from "./endings.ts";
import { paceOf, type Pace } from "./pace.ts";
import { pairsOf, type PairFigures } from "./pairs.ts";
import { playFiguresOf, type PlayFigures } from "./play-figures.ts";
import { progressOf, type BoxList, type BoxProgress } from "./progress.ts";
import { bump, finite, readRun, whenOf, type ProfileRun } from "./run.ts";
import { setupFiguresOf, type SetupFigures } from "./setup-figures.ts";
import { tally, type Tally } from "./tally.ts";

export type { ProfileRun } from "./run.ts";
export type { Tally } from "./tally.ts";

/** The sphere of a hero code, or null when the catalog does not know it. */
export type SphereOf = (code: string) => string | null;

export type ScenarioFigures = Tally & { scenarioId: string; averageRounds: number | null; activeMs: number | null; bestScore: number | null };
export type HeroFigures = Tally & { code: string; sphere: string | null };
export type SphereFigures = Tally & { sphere: string };
export type SeatFigures = Tally & { seatCount: 1 | 2 };
export type LineupFigures = Tally & { heroes: string[] };
export type MonthFigures = { month: string; games: number };

export type Profile = {
  total: Tally & { activeMs: number };
  byScenario: ScenarioFigures[];
  byHero: HeroFigures[];
  bySphere: SphereFigures[];
  bySeatCount: SeatFigures[];
  lineups: LineupFigures[];
  byMonth: MonthFigures[];
  endings: Endings;
  setup: SetupFigures;
  /** Null when no run's play facts read. */
  play: PlayFigures | null;
  pace: Pace;
  progress: BoxProgress[];
  pairs: PairFigures[];
};

/** How many line-ups the profile keeps. */
export const LINEUP_LIMIT = 5;

type Count = { games: number; wins: number };
const mostPlayed = (a: { games: number }, b: { games: number }): number => b.games - a.games;

/** "2026-03" in UTC, or null for a run with no time. */
export function monthOf(run: Pick<ProfileRun, "startedAt" | "endedAt">): string | null {
  const when = whenOf(run);
  return when == null ? null : new Date(when).toISOString().slice(0, 7);
}

/** A hero list as a stable key: the codes sorted, so the same three heroes dealt in another order are one line-up. */
const lineupKey = (heroes: readonly string[]): string => [...heroes].sort().join("|");

/** `boxes` is each box's playable scenarios from the catalog (the screen passes them; progress is left empty with none). */
export function profileOf(runs: readonly ProfileRun[], sphereOf: SphereOf = () => null, boxes: readonly BoxList[] = []): Profile {
  const scenarios = new Map<string, { count: Count; rounds: number[]; activeMs: number | null; best: number | null }>();
  const heroes = new Map<string, Count>();
  const spheres = new Map<string, Count>();
  const seats = new Map<string, Count>();
  const lineups = new Map<string, Count & { heroes: string[] }>();
  const months = new Map<string, number>();
  const read = runs.map(readRun);
  let wins = 0;
  let activeMs = 0;

  for (const run of runs) {
    const won = run.result === "won";
    if (won) wins += 1;
    if (finite(run.activeMs)) activeMs += run.activeMs;

    const entry = scenarios.get(run.scenarioId) ?? { count: { games: 0, wins: 0 }, rounds: [], activeMs: null, best: null };
    entry.count = { games: entry.count.games + 1, wins: entry.count.wins + (won ? 1 : 0) };
    if (finite(run.rounds)) entry.rounds.push(run.rounds);
    if (finite(run.activeMs)) entry.activeMs = (entry.activeMs ?? 0) + run.activeMs;
    // A lower score is better and only a win has one.
    if (won && finite(run.score)) entry.best = entry.best == null ? run.score : Math.min(entry.best, run.score);
    scenarios.set(run.scenarioId, entry);

    bump(seats, String(run.seatCount === 2 ? 2 : 1), won);
    const month = monthOf(run);
    if (month) months.set(month, (months.get(month) ?? 0) + 1);

    // A hero counts once for a run, whichever seat dealt it (an online run counts the seat this device played); a sphere counts once for the run, however many of its heroes were in play.
    const seen = new Set<string>();
    const seenSpheres = new Set<string>();
    for (const seat of ownSeats(Array.isArray(run.heroes) ? run.heroes : [], readRunSetup(run.setup ?? null))) {
      const codes = Array.isArray(seat) ? seat.filter((code): code is string => typeof code === "string") : [];
      if (codes.length === 0) continue;
      for (const code of codes) {
        if (seen.has(code)) continue;
        seen.add(code);
        bump(heroes, code, won);
        const sphere = sphereOf(code);
        if (sphere && !seenSpheres.has(sphere)) {
          seenSpheres.add(sphere);
          bump(spheres, sphere, won);
        }
      }
      const key = lineupKey(codes);
      const line = lineups.get(key) ?? { games: 0, wins: 0, heroes: [...codes].sort() };
      lineups.set(key, { ...line, games: line.games + 1, wins: line.wins + (won ? 1 : 0) });
    }
  }

  return {
    total: { ...tally(runs.length, wins), activeMs },
    byScenario: [...scenarios]
      .map(([scenarioId, { count, rounds, activeMs: time, best }]) => ({
        scenarioId,
        ...tally(count.games, count.wins),
        averageRounds: rounds.length === 0 ? null : rounds.reduce((sum, value) => sum + value, 0) / rounds.length,
        activeMs: time,
        bestScore: best,
      }))
      .sort((a, b) => mostPlayed(a, b) || a.scenarioId.localeCompare(b.scenarioId)),
    byHero: [...heroes]
      .map(([code, count]) => ({ code, sphere: sphereOf(code), ...tally(count.games, count.wins) }))
      .sort((a, b) => mostPlayed(a, b) || a.code.localeCompare(b.code)),
    bySphere: [...spheres].map(([sphere, count]) => ({ sphere, ...tally(count.games, count.wins) })).sort((a, b) => mostPlayed(a, b) || a.sphere.localeCompare(b.sphere)),
    bySeatCount: [...seats].map(([key, count]) => ({ seatCount: key === "2" ? (2 as const) : (1 as const), ...tally(count.games, count.wins) })).sort((a, b) => a.seatCount - b.seatCount),
    lineups: [...lineups.values()]
      .map(({ heroes: codes, games, wins: won }) => ({ heroes: codes, ...tally(games, won) }))
      .sort((a, b) => mostPlayed(a, b) || a.heroes.join("|").localeCompare(b.heroes.join("|")))
      .slice(0, LINEUP_LIMIT),
    byMonth: [...months].map(([month, games]) => ({ month, games })).sort((a, b) => a.month.localeCompare(b.month)),
    endings: endingsOf(read),
    setup: setupFiguresOf(read),
    play: playFiguresOf(read),
    pace: paceOf(read),
    progress: progressOf(read, boxes),
    pairs: pairsOf(read),
  };
}
