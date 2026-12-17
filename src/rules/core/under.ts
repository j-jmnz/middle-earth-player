// Rules: rr.in-play-and-out-of-play (data/rules/entries.json).
// The cards lying under a location and the shadow cards dealt to an enemy, read from the state: zones.ts re-exports them.
import type { CardInstance, ScenarioState } from "./state.ts";
import { compareIds } from "./compare.ts";

// The cards facedown under a location (141049:A:1), in instance id order (the order the cards were made, not the order
// they were placed): the rules give the cards under a location no order, and the id keeps the list stable.
export function cardsUnder(state: ScenarioState, locationId: string): string[] {
  return Object.values(state.cards)
    .filter((card) => card.zone === "under" && card.host === locationId)
    .sort((left, right) => compareIds(left.id, right.id))
    .map((card) => card.id);
}

// The facedown player cards under a location (Truly Lost, 18075:A:1): the cards under it that a player owns, in instance id order.
export function playerCardsUnder(state: ScenarioState, locationId: string): string[] {
  // Poison under a character is a facedown player card too, but not one a card of the scenario holds under a location (families/poison).
  return cardsUnder(state, locationId).filter((id) => state.cards[id]?.owner != null && state.cards[id]?.poison !== true);
}

// Every shadow card dealt to the enemy, the first one first.
export function shadowCards(instance: CardInstance | undefined): string[] {
  if (!instance) return [];
  return [...(instance.shadowId ? [instance.shadowId] : []), ...(instance.extraShadowIds ?? [])];
}
