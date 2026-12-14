// How games ended (docs/plans/anonymous-statistics.md, 1. The profile): the cause of each lost game, in all and by quest, the threat at the
// end and the closest escapes. A lost run with no stored cause, and a run with no stored threat, are left out of the figure, never counted as 0.
import { lossCauseOf } from "../../../stats/loss-cause.ts";
import { causeWords } from "../runs.ts";

import { finite, whenOf, type ReadRun } from "./run.ts";

export type CauseFigures = { cause: string; games: number };
export type QuestLosses = { scenarioId: string; games: number; causes: CauseFigures[] };
export type Escape = { runId: string; scenarioId: string; threat: number; rounds: number | null; endedAt: number | null };

export type Endings = {
  /** Lost games and why, most common first. */
  losses: { games: number; causes: CauseFigures[]; byScenario: QuestLosses[] };
  /** The threat at the end, on average, over the games that kept it: the highest seat's of each game (the seat closest to elimination). */
  threat: { games: number; average: number } | null;
  /** The wins that ended on the highest threat, at most `ESCAPE_LIMIT`. */
  escapes: Escape[];
};

export const ESCAPE_LIMIT = 3;

/** A stored loss cause as a short, stable group: the elimination sentence names the seat and the level, a quest card's loss line is kept as it is. */
export function causeGroup(cause: string): string {
  const said = causeWords(cause) ?? cause;
  // The four words of a game row (stats/loss-cause.ts) decide the first three groups, so the Profile and the statistics group a sentence alike.
  const word = lossCauseOf(said);
  if (word === "threat") return "Threat reached the elimination level";
  if (word === "heroes") return "Every hero destroyed";
  return word === "defeat" ? "Every player is eliminated" : said.replace(/\.$/, "");
}

const byGames = (a: CauseFigures, b: CauseFigures): number => b.games - a.games || a.cause.localeCompare(b.cause);
const ranked = (map: Map<string, number>): CauseFigures[] => [...map].map(([cause, games]) => ({ cause, games })).sort(byGames);

export function endingsOf(runs: readonly ReadRun[]): Endings {
  const all = new Map<string, number>();
  const quests = new Map<string, Map<string, number>>();
  let lost = 0;
  const peaks: number[] = [];
  const wins: Escape[] = [];

  for (const { run } of runs) {
    const peak = Array.isArray(run.threats) ? Math.max(...run.threats.filter(finite)) : Number.NaN;
    if (Number.isFinite(peak)) peaks.push(peak);
    if (run.result === "won") {
      if (Number.isFinite(peak)) wins.push({ runId: run.id, scenarioId: run.scenarioId, threat: peak, rounds: run.rounds, endedAt: whenOf(run) });
      continue;
    }
    if (run.lossCause == null || run.lossCause === "") continue;
    lost += 1;
    const group = causeGroup(run.lossCause);
    all.set(group, (all.get(group) ?? 0) + 1);
    const quest = quests.get(run.scenarioId) ?? new Map<string, number>();
    quest.set(group, (quest.get(group) ?? 0) + 1);
    quests.set(run.scenarioId, quest);
  }

  return {
    losses: {
      games: lost,
      causes: ranked(all),
      byScenario: [...quests]
        .map(([scenarioId, causes]) => ({ scenarioId, games: [...causes.values()].reduce((sum, n) => sum + n, 0), causes: ranked(causes) }))
        .sort((a, b) => b.games - a.games || a.scenarioId.localeCompare(b.scenarioId)),
    },
    threat: peaks.length === 0 ? null : { games: peaks.length, average: peaks.reduce((sum, n) => sum + n, 0) / peaks.length },
    escapes: wins.sort((a, b) => b.threat - a.threat || (b.endedAt ?? 0) - (a.endedAt ?? 0)).slice(0, ESCAPE_LIMIT),
  };
}
