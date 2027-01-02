// The progression a standalone briefing is opened for (the route's `progression` parameter): read from the saved row and the run records.
import { useMemo } from "react";

import { findProgressionPath } from "../../campaign/progression/paths";
import { useDatabases } from "../data/databases";
import { useProgressions } from "../data/progression-store";
import { progressionBriefing, type ProgressionBriefing } from "./briefing";
import { useFanMadeOn } from "./computed";
import { useWonRuns } from "./use-wins";

/** What a briefing says of its progression: the deal, or why there is none. `missing`: the id names no progression this device holds (deleted, or never made here). */
export type BriefingRead = { kind: "missing" } | { kind: "found"; briefing: ProgressionBriefing };

/** The briefing's progression (`nightmare`: opened for the quest of a Nightmare step): null while `progressionId` is empty (a briefing from the Scenarios tab); `missing` for an id the device does not hold or whose path this build does not know. */
export function useProgressionBriefing(progressionId: string, scenarioId: string, nightmare: boolean): BriefingRead | null {
  const { user } = useDatabases();
  const progressions = useProgressions();
  const wins = useWonRuns(user, progressionId !== "");
  const fanMade = useFanMadeOn();
  const progression = progressions.find((item) => item.id === progressionId);
  return useMemo(() => {
    if (progressionId === "") return null;
    const path = progression ? findProgressionPath(progression.path) : undefined;
    return progression && path ? { kind: "found", briefing: progressionBriefing({ progression, path, wins, fanMade, scenarioId, nightmare }) } : { kind: "missing" };
  }, [progressionId, progression, wins, fanMade, scenarioId, nightmare]);
}
