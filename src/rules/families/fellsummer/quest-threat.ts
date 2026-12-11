// Rules: rr.step-3-4 (data/rules/entries.json); ledger lines 308007:A:2, 308008:A:1.
// The threat a failed quest raises is cut by what `ReduceQuestThreat` gives: a lasting cut a seat holds until the end of the round (Blue Staff), and the constant records in play (Emissary of the East), each read from its controller's side.
import type { Instruction } from "../../../catalog/boundary.ts";
import { resolveAmount } from "../../interpret/amounts.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, livingSeats } from "../../core/state.ts";
import type { Focus } from "../index.ts";

type Reduce = Extract<Instruction, { verb: "ReduceQuestThreat" }>;

/** How much less threat a failed quest raises for the seat now. */
export function questThreatCut(state: ScenarioState, seat: number, ctx: ReduceContext): number {
  let cut = heldAmount(state, `seat:${seat}`, "questThreatCut");
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "ReduceQuestThreat" || instruction.until !== undefined) continue;
    cut += Math.max(0, resolveAmount(state, instruction.amount, { actor: source.controller ?? state.firstPlayer, sourceId: source.id }, ctx));
  }
  return cut;
}

/** ReduceQuestThreat with `until`: each living seat holds the cut until the end of the round. A constant record (no `until`) is read by questThreatCut. */
export function reduceQuestThreat(state: ScenarioState, instruction: Reduce, focus: Focus, ctx: ReduceContext): ScenarioState {
  if (instruction.until === undefined) return state;
  const amount = Math.max(0, resolveAmount(state, instruction.amount, { actor: focus.seat, sourceId: focus.sourceId }, ctx));
  if (amount === 0) return state;
  const cuts = livingSeats(state).map((seat) => ({ instanceId: `seat:${seat}`, sourceId: focus.sourceId ?? "table", stat: "questThreatCut" as const, amount, until: instruction.until! }));
  return { ...state, modifiers: [...state.modifiers, ...cuts] };
}
