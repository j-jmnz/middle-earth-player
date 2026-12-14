// Progress through each campaign and cycle (docs/plans/anonymous-statistics.md, 1. The profile): for each box the player has played at least
// once, the quests won at least once and the quests never won, against the box's list of playable scenarios the caller passes from the
// catalog. A won run counts for the box that lists its scenario, whichever campaign or standalone game it came from.
import type { ReadRun } from "./run.ts";

export type BoxList = { id: string; name: string; scenarios: readonly string[] };
export type BoxProgress = { id: string; name: string; won: string[]; unwon: string[] };

export function progressOf(runs: readonly ReadRun[], boxes: readonly BoxList[]): BoxProgress[] {
  const played = new Set(runs.map(({ run }) => run.scenarioId));
  const won = new Set(runs.filter(({ run }) => run.result === "won").map(({ run }) => run.scenarioId));
  return boxes
    .filter((box) => box.scenarios.some((id) => played.has(id)))
    .map((box) => ({ id: box.id, name: box.name, won: box.scenarios.filter((id) => won.has(id)), unwon: box.scenarios.filter((id) => !won.has(id)) }));
}
