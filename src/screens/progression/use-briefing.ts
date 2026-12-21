// The progression a standalone briefing is opened for (the route's `progression` parameter): read once when the briefing opens, from the saved row and the run records.
import { useMemo, useState } from "react";

import { progressionPath } from "../../campaign/progression/paths";
import { useDatabases } from "../data/databases";
import { listWonRuns } from "../data/progression-data";
import { useProgressions } from "../data/progression-store";
import { progressionBriefing, type ProgressionBriefing } from "./briefing";
import { fanMadeOn } from "./computed";

/** A path the data does not hold reads as no progression. */
function briefingOrNull(input: Omit<Parameters<typeof progressionBriefing>[0], "path"> & { pathId: string }): ProgressionBriefing | null {
  try {
    return progressionBriefing({ ...input, path: progressionPath(input.pathId) });
  } catch {
    return null;
  }
}

/** The briefing's progression, or null while `progressionId` names none the device holds (or is empty). */
export function useProgressionBriefing(progressionId: string, scenarioId: string): ProgressionBriefing | null {
  const { user } = useDatabases();
  const progressions = useProgressions();
  // Read once, as the screen opens: a win written meanwhile cannot happen on this screen.
  const [wins] = useState(() => (progressionId === "" ? [] : listWonRuns(user)));
  const [fanMade] = useState(fanMadeOn);
  const progression = progressions.find((item) => item.id === progressionId);
  return useMemo(() => (progression ? briefingOrNull({ progression, pathId: progression.path, wins, fanMade, scenarioId }) : null), [progression, wins, fanMade, scenarioId]);
}
