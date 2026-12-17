// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); ledger line 500002:B:2.
//
// The table flag `noteQuestingProgress`, held by Escorted "Prisoners" (500002) while it is the stage: the progress placed on the current quest in the quest phase is noted only when questing successfully placed it (rr.step-3-4), not an effect's or a side quest's.
// The note is the one `questProgressNoted` reads (families/wizardry/progress.ts); it lasts to the end of the round, so the Forced effect at the end of the quest phase still reads it.
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";

/** The note for progress that questing placed in the quest phase, or null when it is none (the table holds no `noteQuestingProgress`, or the progress is an effect's: the caller then reads its other flags). */
export function noteQuestingProgress(state: ScenarioState, amount: number, byQuesting: boolean): ScenarioState | null {
  if (!byQuesting || state.phase !== "Quest" || !flagged(state, "table", "noteQuestingProgress")) return null;
  return { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "questProgressPhase", amount, until: "endOfRound" }] };
}
