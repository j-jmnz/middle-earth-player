// Rules: rr.cannot, rr.the-word-choose, rr.triggered-ability, rr.travel (data/rules/entries.json); ledger lines 307092:A:2, 307095:A:2, 309073:B:1, 310103:A:1, 146066:B:1, 04015:A:2, 02043:A:2.
// A location the instruction after a Pick could not make the active location is no valid target of that Pick: it "cannot become the active location" or cannot leave the staging area (core/zone-bars.ts), no player card
// may make a location active (301013:A:1), only a quest card may make it active (04015:A:2, 02043:A:2), or, for an effect that travels there, the players cannot travel to it. So an ability with no other target is not offered and its cost is not paid.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import { cannotBecomeActive, cannotLeaveStaging } from "../../core/zone-bars.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { makeActiveBarred, travelBlocked } from "../../interpret/restrictions.ts";

/** How an instruction would make a location active: by travelling to it, or without travelling. */
export type Activation = "travel" | "active";

/** How the instruction after a Pick (or a PickEncounter) makes the card it chose the active location, or undefined when it does not. */
export function activationPicked(instruction: Instruction | undefined): Activation | undefined {
  if (instruction?.verb === "MakeActive") return instruction.random !== true && (instruction.target ?? "picked") === "picked" ? "active" : undefined;
  if (instruction?.verb === "TravelTo") return (instruction.target ?? "picked") === "picked" ? "travel" : undefined;
  return instruction?.verb === "MoveEncounterCard" && instruction.to === "activeLocation" && (instruction.card ?? "picked") === "picked" ? "active" : undefined;
}

/** Whether the effect of the source could not make this location active that way. */
export function activationBarred(state: ScenarioState, id: string, sourceId: string | null, how: Activation, ctx: ReduceContext): boolean {
  return makeActiveBarred(state, ctx, sourceId, id) || (how === "travel" ? travelBlocked(state, ctx, id) : cannotBecomeActive(state, id) || (state.cards[id]?.zone === "staging" && cannotLeaveStaging(state, id)));
}
