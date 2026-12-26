// Rules: alep.last-gasp, rr.forced, rr.first-player (data/rules/entries.json); ledger lines 308020:A:2, 308032:A:1. The set of enemies is fixed as the trigger starts (docs/agents/effect-authoring.md, Readings the review catches).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { distinctChoices, type ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { askTarget } from "../../../windows/choices.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";
import { lastGaspsOf, triggerLastGasp } from "../shared/last-gasp.ts";

/** BreeLastGasps: the chooser picks which enemy left resolves next; the verb goes back to the head of the effect's queue for the others, so what follows the effect still reads whether any was triggered. */
export function lastGasps(state: ScenarioState, instruction: InstructionOf<"BreeLastGasps">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const now = pickCandidates(state, instruction.each, focus.seat, [], focus.sourceId, ctx, undefined, undefined, true);
  const left = (instruction.remaining ?? now).filter((id) => now.includes(id) && lastGaspsOf(state, id, focus.seat, ctx).found.length > 0);
  if (left.length === 0) return state;
  const chooser = instruction.by === "actor" ? focus.seat : state.firstPlayer;
  const options = distinctChoices(state, left);
  const chosen = focus.chosen != null && left.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) return askTarget(state, { instruction: { ...instruction, remaining: left }, seat: chooser, chosen: null }, options);
  const data = topFrame(state)?.data;
  const rest = left.filter((id) => id !== chosen);
  const next = rest.length > 0 && data?.kind === "effect" ? patchTop(state, { data: { ...data, queue: [{ instruction: { ...instruction, remaining: rest }, seat: focus.seat, chosen: null }, ...data.queue] } }) : state;
  return triggerLastGasp(next, { verb: "TriggerLastGasp", ...(instruction.by ? { by: instruction.by } : {}) }, { ...focus, chosen }, ctx, steps);
}
