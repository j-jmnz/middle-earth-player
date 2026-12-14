// Streaks and pace (docs/plans/anonymous-statistics.md, 1. The profile). The streaks follow the order the games ended in; a run with no time
// (a back-filled win) is left out of them, since its place in the order is not known. The weekly figure is the games over the weeks from the
// first game to the last (at least one week), so a quiet month lowers it.
import { finite, whenOf, type ReadRun } from "./run.ts";

export type Streak = { result: "won" | "lost"; games: number };
export type LongestGame = { runId: string; scenarioId: string; activeMs: number };

export type Pace = {
  longestWin: number;
  longestLoss: number;
  /** The run of the same result the last game ended; null with no timed game. */
  current: Streak | null;
  /** Games a week on average, or null with no timed game. */
  perWeek: number | null;
  longest: LongestGame | null;
};

const WEEK = 7 * 24 * 3_600_000;

export function paceOf(runs: readonly ReadRun[]): Pace {
  const timed = runs.flatMap(({ run }) => {
    const when = whenOf(run);
    return when == null ? [] : [{ when, won: run.result === "won" }];
  });
  // Array.prototype.sort is stable, so two games with one end time keep the order they were written in.
  timed.sort((a, b) => a.when - b.when);
  let longestWin = 0;
  let longestLoss = 0;
  let current = null as Streak | null;
  for (const game of timed) {
    const result = game.won ? "won" : "lost";
    current = current?.result === result ? { result, games: current.games + 1 } : { result, games: 1 };
    if (result === "won") longestWin = Math.max(longestWin, current.games);
    else longestLoss = Math.max(longestLoss, current.games);
  }
  const first = timed[0]?.when;
  const last = timed[timed.length - 1]?.when;
  let longest: LongestGame | null = null;
  for (const { run } of runs) {
    if (finite(run.activeMs) && run.activeMs > (longest?.activeMs ?? 0)) longest = { runId: run.id, scenarioId: run.scenarioId, activeMs: run.activeMs };
  }
  return { longestWin, longestLoss, current, perWeek: first == null || last == null ? null : timed.length / Math.max(1, Math.ceil((last - first) / WEEK)), longest };
}
