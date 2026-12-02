// Rules: rr.travel, rr.step-4-2 (data/rules/entries.json); ledger line 906005:A:2. "The players (as a group) exhaust X characters" to travel: a Repeat of a pick of ready characters and an exhaust of it. With fewer ready characters than the Repeat needs the cost cannot be paid.
import type { Instruction } from "../../../catalog/boundary.ts";

import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import type { ScenarioState } from "../../core/state.ts";

/** True for a Repeat Travel step that exhausts a picked card each time and has fewer cards to pick than times. False for any other instruction. */
export function exhaustRepeatUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  if (instruction.verb !== "Repeat") return false;
  const pick = instruction.instructions.find((inner) => inner.verb === "Pick");
  if (pick?.verb !== "Pick" || !instruction.instructions.some((inner) => inner.verb === "Exhaust" && inner.target?.kind === "picked")) return false;
  const needed = resolveAmount(state, instruction.times, frameScope(state, state.firstPlayer, locationId), ctx);
  return pickCandidates(state, pick.pick, state.firstPlayer, [], locationId, ctx).length < needed;
}
