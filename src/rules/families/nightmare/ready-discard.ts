// Rules: rr.refresh-phase, rr.cost, rr.cancel (data/rules/entries.json); ledger line 903925:A:2.
import { heldAmount, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { queueEvent } from "../../windows/queue.ts";

// A hero that holds `readyDiscards` readies only when its controller discards that many cards from the top of his deck ("it does not ready unless attached hero's controller discards a card from the top of his deck", 903925:A:2). Returns the state with the cards discarded, or null when the deck holds
// too few: the hero stays exhausted. The price is read by every ready of a card (readyCard); the refresh phase asks the controller first (families/attachments/ready.ts). A hero that holds none is as it was.
export function readyAfterDiscard(state: ScenarioState, id: string): ScenarioState | null {
  if (state.modifiers.length === 0) return state;
  const price = heldAmount(state, id, "readyDiscards");
  const seat = state.cards[id]?.controller;
  if (price <= 0 || seat == null) return state;
  const top = (state.seats[seat]?.deck ?? []).slice(0, price);
  if (top.length < price) return null;
  return top.reduce((next, card) => queueEvent(moveCard(next, card, { zone: "discard", seat }), { trigger: "discardedFromDeck", seat, cardId: card }), state);
}

// The deck a hero holding `readyDiscards` pays from has enough cards to ready it now (the refresh phase asks only then).
export function canPayReadyDiscard(state: ScenarioState, id: string): boolean {
  return readyAfterDiscard(state, id) != null;
}
