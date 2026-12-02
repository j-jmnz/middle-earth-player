// Rules: rr.refresh-phase, rr.cost, rr.cancel (data/rules/entries.json); ledger line 903925:A:2.
import { heldAmount, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { queueEvent } from "../../windows/queue.ts";

// The cards the hero's controller must discard for it to ready (0 for a hero that holds none).
export function readyDiscardPrice(state: ScenarioState, id: string): number {
  // Only a hero holds the price (Paralyzing Fear, 903925:A:2): an ally's ready reads no modifier.
  return state.modifiers.length === 0 || state.cards[id]?.zone !== "heroes" ? 0 : heldAmount(state, id, "readyDiscards");
}

// A hero that holds `readyDiscards` readies only when its controller discards that many cards from the top of his deck ("it does not ready unless attached hero's controller discards a card from the top of his deck", 903925:A:2). Returns the state with the cards discarded, or null when the deck holds
// too few: the hero stays exhausted. Only the refresh phase's question, once the controller has said yes, pays it (ReadyAfterDiscard, families/attachments/ready.ts): any other ready of the hero does nothing. A hero that holds none is as it was.
export function readyAfterDiscard(state: ScenarioState, id: string): ScenarioState | null {
  const price = readyDiscardPrice(state, id);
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
