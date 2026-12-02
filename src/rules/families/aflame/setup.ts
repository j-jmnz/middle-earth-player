// Rules: rr.setup, rr.search (data/rules/entries.json); ledger line 904801:A:3 (Raid on the Grey Havens Nightmare). "Instead of adding Dream-chaser to the staging area during setup": the scenario's piles stage the card, so the Nightmare Setup puts it back into the encounter deck,
// which the Setup then shuffles, and the players search for it.
import type { ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";

/** ReturnStagedToDeck: the card with this code in the staging area goes back into the encounter deck (the deck is shuffled by a ShuffleEncounterDeck after it). Nothing happens when it is not in the staging area. */
export function returnStagedToDeck(state: ScenarioState, code: string): ScenarioState {
  let next = state;
  for (const id of state.staging) if (state.cards[id]?.code === code) next = moveCard(next, id, { zone: "encounterDeck" });
  return next;
}
