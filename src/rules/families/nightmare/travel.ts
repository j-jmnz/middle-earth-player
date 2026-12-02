// Rules: rr.travel, rr.damage (data/rules/entries.json); ledger line 904004:A:2. "Each player deals 1 damage to an exhausted character he controls to travel here": a Travel cost of damage on a card each player picks; a player with no card to pick cannot pay it, so the players cannot travel (rr.travel).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { livingSeats, type ScenarioState } from "../../core/state.ts";

/** Whether this instruction of a Travel line is a damage every player deals to a card he picks, and some player has no such card. */
export function damageCostUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  if (instruction.verb !== "ForEachPlayer" || !instruction.instructions.some((inner) => inner.verb === "DamageCard")) return false;
  const cost = instruction.instructions.find((inner) => inner.verb === "Pick");
  return cost?.verb === "Pick" && livingSeats(state).some((seat) => pickCandidates(state, cost.pick, seat, [], locationId, ctx).length === 0);
}
