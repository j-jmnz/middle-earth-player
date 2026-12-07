// Rules: rr.travel, rr.active-location (data/rules/entries.json); ledger lines 12044:A:1, 12041:B:1. What the grapple family says about traveling: a location that gains a Travel cost ("each other Deck location
// in play gains: Travel: Each player must exhaust a character he controls to travel here") and the quest stage that lets the players travel while another location is active.
import type { Instruction } from "../../../catalog/boundary.ts";
import { EXHAUST_COST } from "../../../catalog/families/grapple.ts";

import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { safeTravelCosts } from "../nightmare/safe-travel.ts";
import { vastTravel } from "../eorl/vast.ts";

/** The Travel cost a card gave the location (flag travelExhaust, and with the game's context the extra costs of traveling to a safe location, families/nightmare/safe-travel.ts, and the vast keyword's, families/eorl/vast.ts), after the ones printed on it. */
export function grantedTravel(state: ScenarioState, locationId: string, ctx?: ReduceContext): readonly Instruction[] {
  const exhaust = flagged(state, locationId, "travelExhaust") ? [EXHAUST_COST] : [];
  return ctx ? [...exhaust, ...safeTravelCosts(state, locationId, ctx), ...vastTravel(state, locationId, ctx)] : exhaust;
}

/** The players may travel to a location in the staging area while another location is the active location; it returns to the staging area (flag travelOverActive on the table). */
export function travelsOverActive(state: ScenarioState): boolean {
  return heldAmount(state, "table", "travelOverActive") > 0;
}
