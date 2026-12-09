// Rules: emce.side-quests-in-play (data/rules/entries.json). The title of a choice sheet that its effect frame fixes: the armies' stage choice and the first player's choice of the current quest. Pure.
import { FORDS_FORCED } from "../../rules/families/eorl/isen/fords.ts";
import { ARMIES_STAGE_FRAME } from "../../rules/families/armies/stages.ts";
import { CURRENT_QUEST_FRAME } from "../../rules/families/wilderland/night.ts";

/** The title the frame `effectId` gives its sheet, or null where the sheet is titled by its source card. */
export function frameTitle(effectId: string | undefined): string | null {
  if (effectId === ARMIES_STAGE_FRAME) return "Current quest stage";
  // Narrow Crossing's Forced effect at the end of the planning phase (306193:A:1) asks only Grimrede's tax; the phase rail reads Quest while it resolves.
  if (effectId === FORDS_FORCED) return "The tax";
  return effectId === CURRENT_QUEST_FRAME ? "Choose the current quest" : null;
}
