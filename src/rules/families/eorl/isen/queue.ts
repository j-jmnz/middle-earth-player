// Rules: rr.effects (data/rules/entries.json). The two small helpers the verbs of Blood in the Isen share: queueing instructions ahead of the rest of the running effect, and the first player's choice among named options that comes back to the verb.
import type { Instruction } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause, UNATTRIBUTED, type Cause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { askTarget } from "../../../windows/choices.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";

/** Instructions put ahead of the rest of the running effect, for the seat, under `named` or else the cause of the instruction that queues them; the state is unchanged outside an effect frame. */
export function queueFront(state: ScenarioState, seat: number, instructions: readonly Instruction[], steps: EngineStep[], named?: Cause): ScenarioState {
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect" || instructions.length === 0) return state;
  const cause = named ?? currentCause(steps, UNATTRIBUTED);
  return patchTop(state, { data: { ...data, queue: [...instructions.map((instruction) => ({ instruction, seat, chosen: null, ...(cause === UNATTRIBUTED ? {} : { cause }) })), ...data.queue] } });
}

/** `seat` chooses one of `options`; the answer comes back to `instruction` as its `chosen`. */
export function askSeat(state: ScenarioState, seat: number, instruction: Instruction, options: readonly string[], steps: EngineStep[], rule: string): ScenarioState {
  return askTarget(state, { instruction, seat, chosen: null, cause: currentCause(steps, ruleCause(rule)) }, options);
}

const raisesByShortfall = (instruction: Instruction): boolean => (instruction.verb === "RaiseThreat" && typeof instruction.amount === "object" && "fordsShortfall" in instruction.amount) || (instruction.verb === "ForEachPlayer" && instruction.instructions.some(raisesByShortfall));

/** The check that follows the placement or the removal ("After resolving the above Forced effect, ... raise your threat by the difference") is the second line of the same record: the items still queued for it name `line`, so its threat steps cite it and not the first line. */
export function citeCheck(state: ScenarioState, line: string): ScenarioState {
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect") return state;
  const queue = data.queue.map((item) => (raisesByShortfall(item.instruction) && item.cause && "effect" in item.cause ? { ...item, cause: { effect: item.cause.effect, line } } : item));
  return patchTop(state, { data: { ...data, queue } });
}
