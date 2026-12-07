// Rules: hrd.current-quest (data/rules/entries.json); ledger lines 300070:A:2, 300070:B:2.
// The ceiling of the side quest of The Battle for the Beacon, in a module of its own so the quest code can read it without the beacon's verbs.
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount } from "../../core/state.ts";

/** The room the card's ceiling leaves for progress ("Cannot have more than X progress", 300070:A:2): MAX_SAFE_INTEGER for a card with none. Read by progressRoom (families/south/locations.ts) and by the progress the quest phase places on a side quest (families/wilderland/night-quest.ts). */
export function ceilingRoom(state: ScenarioState, id: string): number {
  const ceiling = heldAmount(state, id, "progressCeiling");
  return ceiling > 0 ? Math.max(0, ceiling - (state.cards[id]?.progress ?? 0)) : Number.MAX_SAFE_INTEGER;
}
