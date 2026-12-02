// Rules: rr.explored, rr.active-location, rr.step-3-4 (data/rules/entries.json); ledger line 902501:A:3.
// Assault on Osgiliath Nightmare: "remaining progress made beyond the active location's quest points is placed on the chosen location". The Response puts the flag `leftoverProgressHere` on the chosen location until the end of the phase; the quest's
// placement (rules/quest/quest.ts placeQuestProgress) offers the progress that the active location could not take, from questing, to this card before the current quest.
import type { EngineStep } from "../../../core/intents.ts";
import { ruleCause } from "../../../core/cause.ts";
import { destroyCard, modifiedStat } from "../../../core/keywords.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { flagged, inPlay, updateCard, type ScenarioState } from "../../../core/state.ts";

/**
 * The progress left over from questing goes on the location the players chose, when the flag is held and an active location was in play before the placement. Returns `remaining` unchanged otherwise.
 * `before` is the state when the placement began, so a location the placement explored still counts as the active one.
 */
export function leftoverToChosen(before: ScenarioState, state: ScenarioState, remaining: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], questing: boolean): { state: ScenarioState; remaining: number } {
  if (remaining <= 0 || !questing || state.modifiers.length === 0) return { state, remaining };
  if (!Object.values(before.cards).some((card) => card.zone === "activeLocation")) return { state, remaining };
  const chosen = Object.values(state.cards).find((card) => inPlay(card.zone) && flagged(state, card.id, "leftoverProgressHere"));
  if (!chosen) return { state, remaining };
  const next = updateCard(state, chosen.id, { progress: chosen.progress + remaining });
  steps.push({ kind: "progress", targetId: chosen.id, amount: remaining, cause: ruleCause("rr.explored") });
  const points = modifiedStat(next, chosen, "questPoints", cards);
  const after = next.cards[chosen.id];
  return { state: after && points != null && after.progress >= points ? destroyCard(next, chosen.id, cards, steps, true) : next, remaining: 0 };
}
