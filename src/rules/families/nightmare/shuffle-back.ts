// Rules: rr.destroy, rr.damage, rr.forced (data/rules/entries.json); ledger line 905502:A:2.
// "Forced: If A Murder of Crows would be destroyed, shuffle it back into the encounter deck instead": the enemy that holds the flag `shufflesInsteadOfDestroyed` (a constant record of the card, target self) is never destroyed:
// core/destroy.ts takes all damage off it and shuffles it into the encounter deck, so no "destroyed" effect hears it. The flag is a modifier only this record sets: no game that lacks the card stores or reads more.
import { shuffleIds } from "../../core/seed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { moveToEncounterDeckDown } from "../../core/zones.ts";

/** Whether the enemy holds the flag (every other game: one length test). */
export function shufflesInsteadOfDestroyed(state: ScenarioState, instance: CardInstance): boolean {
  return state.modifiers.length > 0 && flagged(state, instance.id, "shufflesInsteadOfDestroyed");
}

/** The enemy heals, goes facedown into the encounter deck and the deck is shuffled. */
export function shuffleBackInstead(state: ScenarioState, id: string): ScenarioState {
  const put = moveToEncounterDeckDown(updateCard(state, id, { damage: 0 }), id);
  if (!put.moved) return put.state;
  const shuffled = shuffleIds(put.state.encounterDeck, put.state.seed, put.state.seedCursor);
  return { ...put.state, encounterDeck: shuffled.ids, seedCursor: shuffled.cursor };
}
