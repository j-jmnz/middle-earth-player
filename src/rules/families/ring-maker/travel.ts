// Rules: rr.travel, rr.first-player, rm.the-orcs-search (data/rules/entries.json); ledger lines 903504:A:2, 903505:A:3, 903006:A:2. A Travel cost that needs a card the players may not find cannot be paid, and the location cannot be traveled to (rr.travel).
// Entwood: "Travel: The first player engages the highest engagement cost Huorn enemy in the staging area." With no such enemy in the staging area the players cannot travel to it. The Travel line is
// PickHighestEngagement (the enemy with the Trait in the staging area that costs most) and Engage; the unpayable test reads the pick.
import type { Instruction } from "../../../catalog/boundary.ts";

import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";

/** "Place 2 damage on an Ost-in-Edhil location in play to travel here" (903504:A:2) and "place a card from his hand facedown underneath The Orcs' Search to travel here" (903505:A:3): the Pick before the cost must find a card. */
export function travelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  const cost = instruction.verb === "PlaceCardUnder" || (instruction.verb === "DamageCard" && instruction.target === "picked");
  if (!cost) return false;
  const code = state.cards[locationId]?.code;
  const pick = ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === "travel").flatMap((effect) => effect.instructions).find((other) => other.verb === "Pick");
  return pick?.verb === "Pick" && pickCandidates(state, pick.pick, state.activeSeat, [], locationId, ctx).length === 0;
}

/** A Travel line's PickHighestEngagement cannot be paid while no enemy with its Trait is in the staging area. False for every other instruction. */
export function engageHighestUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  if (instruction.verb !== "PickHighestEngagement") return false;
  return !state.staging.some((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy" && hasTrait(state, id, instruction.trait, ctx));
}
