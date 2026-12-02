// Rules: rr.travel, rr.damage (data/rules/entries.json); ledger lines 904004:A:2, 903504:A:2, 903505:A:3. A Travel cost on a card the players pick cannot be paid when no card can be picked, and the players cannot travel (rr.travel).
// Two shapes of the line: "Each player deals 1 damage to an exhausted character he controls to travel here" (a ForEachPlayer that holds the Pick and the damage), and "Place 2 damage on an Ost-in-Edhil location in play to travel here" or "place a card from
// his hand facedown underneath The Orcs' Search" (the Pick is an instruction of the line before the cost, which is a DamageCard on the picked card or a PlaceCardUnder).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { livingSeats, type ScenarioState } from "../../core/state.ts";

/** Whether this instruction of a Travel line is a cost on a card the players pick and no card can be picked (every player's, for the first shape; the active player's for the second). False for every other instruction. */
export function damageCostUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  if (instruction.verb === "ForEachPlayer") {
    if (!instruction.instructions.some((inner) => inner.verb === "DamageCard")) return false;
    const cost = instruction.instructions.find((inner) => inner.verb === "Pick");
    return cost?.verb === "Pick" && livingSeats(state).some((seat) => pickCandidates(state, cost.pick, seat, [], locationId, ctx).length === 0);
  }
  if (instruction.verb !== "PlaceCardUnder" && !(instruction.verb === "DamageCard" && instruction.target === "picked")) return false;
  const code = state.cards[locationId]?.code;
  const pick = ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === "travel").flatMap((effect) => effect.instructions).find((other) => other.verb === "Pick");
  return pick?.verb === "Pick" && pickCandidates(state, pick.pick, state.activeSeat, [], locationId, ctx).length === 0;
}
