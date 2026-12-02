// Rules: rr.lasting-effects, rr.active-location (data/rules/entries.json); ledger line 905405:A:1 (docs/scenarios/dream-chaser/the-city-of-corsairs.md, Nightmare). "Cancel the first X progress that would be placed on the current quest each round": the cards in play that say so
// hold `questProgressCancel` (X, read live: the holders' amounts add) and the progress cancelled this round is a `questProgressCancelled` count on the table. Progress on the active location is placed first and is never cancelled (the progress that reaches the quest card is what is read).
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, modifierActive } from "../../core/state.ts";

/** `amount` progress is about to be placed on the current quest: the first X of the round are cancelled, the progress already cancelled this round counting against X (X may grow later in the round). The amount left and the state with the count kept. */
export function cancelQuestProgress(state: ScenarioState, amount: number): { state: ScenarioState; amount: number } {
  if (amount <= 0 || state.modifiers.length === 0) return { state, amount };
  const limit = heldAmount(state, "table", "questProgressCancel");
  if (limit <= 0) return { state, amount };
  const cancelled = Math.min(amount, Math.max(0, limit - heldAmount(state, "table", "questProgressCancelled")));
  if (cancelled <= 0) return { state, amount };
  return { state: { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "questProgressCancelled", amount: cancelled, until: "endOfRound" }] }, amount: amount - cancelled };
}

/** "No more than X progress can be placed on the current quest each round" (905301:A:4): the cap held on the table, the progress placed under it counted for the round. The amount that may still be placed and the state with the count kept. */
export function capCurrentQuestProgress(state: ScenarioState, amount: number): { state: ScenarioState; amount: number } {
  if (amount <= 0 || state.modifiers.length === 0 || !state.modifiers.some((modifier) => modifier.stat === "currentQuestProgressCap")) return { state, amount };
  const caps = state.modifiers.filter((modifier) => modifier.stat === "currentQuestProgressCap" && modifierActive(state, modifier)).map((modifier) => modifier.amount);
  if (caps.length === 0) return { state, amount };
  const allowed = Math.min(amount, Math.max(0, Math.min(...caps) - heldAmount(state, "table", "currentQuestProgressPlaced")));
  if (allowed <= 0) return { state, amount: 0 };
  return { state: { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "currentQuestProgressPlaced", amount: allowed, until: "endOfRound" }] }, amount: allowed };
}
