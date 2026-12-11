// Rules: rr.in-play-and-out-of-play (data/rules/entries.json), alep.faq-300085; ledger line 300085:B:2.
// The mark The Last Alliance puts on a card (widen.ts reads it): put on by the Action, ended by any move into a deck.
import type { ScenarioState } from "../../core/state.ts";

/** The card holds the mark for the round: its amount is the seat of the contract's controller plus 1. */
export function markState(state: ScenarioState, id: string, sourceId: string, seat: number): ScenarioState {
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId, stat: "allianceWiden", amount: seat + 1, until: "endOfRound" }] };
}

/** A card moved into a deck, on top or shuffled, loses the mark: a zone the player cannot see keeps no change (alep.faq-300085). Called as a card moves (core/zones.ts). */
export function dropMark(state: ScenarioState, id: string, zone: string): ScenarioState {
  if (zone !== "deck" || state.modifiers.length === 0 || state.traitPairs == null) return state;
  const kept = state.modifiers.filter((modifier) => modifier.instanceId !== id || modifier.stat !== "allianceWiden");
  return kept.length === state.modifiers.length ? state : { ...state, modifiers: kept };
}
