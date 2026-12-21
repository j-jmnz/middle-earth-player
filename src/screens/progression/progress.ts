// Where a progression stands as the screens read it: the judge (src/campaign/progression/judge.ts) with the scenarios the app deals, so a quest it does not deal yet reads as Coming later.
import { progressOf, type JudgedRun, type ProgressionProgress } from "../../campaign/progression/judge";
import { isPlayable } from "../../campaign/playable";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";

/** `playable` is the app's list of scenarios it deals; a test hands its own. */
export function progressionProgress(progression: Progression, path: ProgressionPath, wins: readonly JudgedRun[], fanMade: boolean, playable: (scenarioId: string) => boolean = isPlayable): ProgressionProgress {
  return progressOf(progression, path, wins, fanMade, playable);
}
