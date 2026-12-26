// Rules: ltp.scoring (data/rules/entries.json): the lower score is the better one. The player's best win of a scenario, for the Log's list of rounds. Pure.
import type { RunRecord } from "../runs.ts";

/** What a run is weighed by. */
export type Weighed = Pick<RunRecord, "scenarioId" | "seatCount" | "result" | "lossCause" | "score" | "setup">;

export type BestOf = { scenarioId: string; seatCount: number; difficulty: string };

/** The lowest score of the runs won in the same scenario, at the same difficulty, with as many players; null when none was. A run that kept no difficulty is left out, and so is one that ended with every player fallen (runs.ts, `lossCause`). */
export function bestWin(runs: readonly Weighed[], { scenarioId, seatCount, difficulty }: BestOf): number | null {
  let best: number | null = null;
  for (const run of runs) {
    if (run.result !== "won" || run.lossCause != null || run.score == null || run.scenarioId !== scenarioId || run.seatCount !== seatCount || run.setup?.difficulty !== difficulty) continue;
    if (best == null || run.score < best) best = run.score;
  }
  return best;
}
