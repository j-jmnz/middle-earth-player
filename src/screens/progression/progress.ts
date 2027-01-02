// Where a progression stands as the screens read it: the judge (src/campaign/progression/judge.ts) with the scenarios the app deals, so a quest it does not deal yet reads as Coming later.
import { progressOf, type JudgedRun, type Playable, type ProgressionProgress } from "../../campaign/progression/judge";
import { isNightmarePlayable, isPlayable } from "../../campaign/playable";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";

/** The app's lists of what it deals: a quest of a Nightmare step needs its Nightmare deck. */
const dealtByApp: Playable = (scenarioId, nightmare) => (nightmare ? isNightmarePlayable(scenarioId) : isPlayable(scenarioId));

/** `playable` is `dealtByApp`; a test hands its own. */
export function progressionProgress(progression: Progression, path: ProgressionPath, wins: readonly JudgedRun[], fanMade: boolean, playable: Playable = dealtByApp): ProgressionProgress {
  return progressOf(progression, path, wins, fanMade, playable);
}
