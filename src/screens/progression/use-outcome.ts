// The progression a standalone outcome belongs to and what it says (outcome.ts): read once for the game, from the saved row and the run records.
import { useMemo, useState } from "react";

import type { Difficulty } from "../../catalog/scenario-data";
import type { JudgedRun } from "../../campaign/progression/judge";
import { progressionPath } from "../../campaign/progression/paths";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionTag } from "../../campaign/run-facts/run-setup";
import { campaignOfScenario } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { listWonRuns, openCampaignIds } from "../data/progression-data";
import { useProgressions } from "../data/progression-store";
import { poolOf } from "../pool/cache";
import { fanMadeOn } from "./computed";
import { namedCards, progressionOutcome, type ProgressionOutcome } from "./outcome";

export type GameOfProgression = { tag: ProgressionTag; scenarioId: string; result: "won" | "lost"; difficulty: Difficulty };

export type OutcomeRead = { progression: Progression; outcome: ProgressionOutcome };

function outcomeOrNull(input: Omit<Parameters<typeof progressionOutcome>[0], "path"> & { pathId: string }): ProgressionOutcome | null {
  try {
    return progressionOutcome({ ...input, path: progressionPath(input.pathId) });
  } catch {
    return null;
  }
}

/** What the outcome says for a game dealt for a progression: null for any other game, and for a progression the device no longer holds. `pending` is the game's own run while it is not written. */
export function useProgressionOutcome(game: GameOfProgression | null, pending: JudgedRun | null): OutcomeRead | null {
  const { catalog, user } = useDatabases();
  const progressions = useProgressions();
  const progression = game ? progressions.find((item) => item.id === game.tag.id) : undefined;
  const tagged = progression !== undefined;
  // The run records are read when the outcome opens; the game's own run is added from `pending`.
  const wins = useMemo(() => (tagged ? listWonRuns(user) : []), [user, tagged]);
  const campaigns = useMemo(() => (tagged ? openCampaignIds(user) : new Set<string>()), [user, tagged]);
  const [fanMade] = useState(fanMadeOn);
  const rows = poolOf(catalog).rows;
  return useMemo(() => {
    if (!game || !progression) return null;
    const box = campaignOfScenario(game.scenarioId);
    const outcome = outcomeOrNull({
      progression,
      pathId: progression.path,
      scenarioId: game.scenarioId,
      result: game.result,
      difficulty: game.difficulty,
      wins,
      pending,
      fanMade,
      campaignOpen: box !== null && campaigns.has(box.id),
      newCards: (packs) => namedCards(rows.filter((row) => packs.includes(row.packCode))),
    });
    return outcome ? { progression, outcome } : null;
  }, [game, progression, wins, campaigns, pending, rows, fanMade]);
}
