// Rules: rr.travel, rr.first-player (data/rules/entries.json); ledger line 903006:A:2. A Travel cost that needs a card the players may not find cannot be paid, and the location cannot be traveled to (rr.travel; the cost on a picked card is nightmare/travel.ts).
// Entwood: "Travel: The first player engages the highest engagement cost Huorn enemy in the staging area." With no such enemy in the staging area the players cannot travel to it. The Travel line is
// PickHighestEngagement (the enemy with the Trait in the staging area that costs most) and Engage; the unpayable test reads the pick.
import type { Instruction } from "../../../catalog/boundary.ts";

import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** A Travel line's PickHighestEngagement cannot be paid while no enemy with its Trait is in the staging area. False for every other instruction. */
export function engageHighestUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  if (instruction.verb !== "PickHighestEngagement") return false;
  return !state.staging.some((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy" && hasTrait(state, id, instruction.trait, ctx));
}
