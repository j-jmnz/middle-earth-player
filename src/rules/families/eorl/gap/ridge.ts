// Rules: rr.travel, rr.cost (data/rules/entries.json); ledger line 303089:A:2.
// "Travel: Deal 1 damage to each exhausted character controlled by the first player" is a cost the players cannot pay with no exhausted character of the first player to damage (rr.cost: a cost needs the potential to change the game state).
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";

/** Whether this instruction of a Travel line is the damage cost of Exposed Ridge and the first player has no exhausted character. */
export function ridgeTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  if (instruction.verb !== "DamageEach" || instruction.pick?.state !== "exhausted" || instruction.pick.controlledBy !== "firstPlayer") return false;
  return pickCandidates(state, instruction.pick, state.firstPlayer, [], locationId, ctx).length === 0;
}
