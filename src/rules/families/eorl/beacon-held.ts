// Rules: rr.cancel (data/rules/entries.json); ledger line 300059:A:2.
// A leaf module, as ceiling.ts is, so the constant win check (interpret/constants.ts) can read it without the beacon's verbs.
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";

/** Whether damage just dealt to the objective that holds `beaconObjective` (Erelas Beacon, 300059:constant:1) still waits for the Responses that can cancel it (rr.cancel): its loss at no hit points remaining is read after them. Any game with no such damage waiting stops at the first check. */
export function beaconHeld(state: ScenarioState): boolean {
  const pending = state.pendingEvents;
  if (!pending || pending.length === 0) return false;
  return pending.some((event) => event.trigger === "damaged" && event.cardId != null && flagged(state, event.cardId, "beaconObjective"));
}
