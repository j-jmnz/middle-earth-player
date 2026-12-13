// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); ledger lines 500005:B:1, 500007. "This stage cannot have more progress than the number of resource tokens on Saruman": a stage that holds `stageCappedByTokens` takes progress only up
// to the resource tokens on the cards in play that hold `tokenCapsStage`. With no such card in play the stage has no cap.
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay } from "../../core/state.ts";

/** How much more progress the stage can take under its token cap: Number.MAX_SAFE_INTEGER with no cap. */
export function tokenCapRoom(state: ScenarioState, stageId: string): number {
  const stage = state.cards[stageId];
  if (!stage || state.modifiers.length === 0 || !flagged(state, stageId, "stageCappedByTokens")) return Number.MAX_SAFE_INTEGER;
  const holders = Object.values(state.cards).filter((card) => inPlay(card.zone) && flagged(state, card.id, "tokenCapsStage"));
  if (holders.length === 0) return Number.MAX_SAFE_INTEGER;
  return Math.max(0, holders.reduce((sum, card) => sum + card.resources, 0) - stage.progress);
}
