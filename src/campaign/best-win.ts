// Rules: ltp.scoring (data/rules/entries.json): the lower score is the better one. The player's best win of a scenario, for the Log's summary. Pure.
import type { RunRecord } from "./runs.ts";

export type BestOf = { scenarioId: string; seatCount: number; difficulty: string };

/** The lowest score of the runs won in the same scenario, at the same difficulty, with as many players, and its rounds; null when none was. A run that kept no difficulty is left out, and so is one that ended with every player fallen (runs.ts, `lossCause`). */
export function bestWin(runs: readonly RunRecord[], { scenarioId, seatCount, difficulty }: BestOf): { score: number; rounds: number | null } | null {
  let best: { score: number; rounds: number | null } | null = null;
  for (const run of runs) {
    if (run.result !== "won" || run.lossCause != null || run.score == null || run.scenarioId !== scenarioId || run.seatCount !== seatCount || run.setup?.difficulty !== difficulty) continue;
    if (!best || run.score < best.score) best = { score: run.score, rounds: run.rounds };
  }
  return best;
}
