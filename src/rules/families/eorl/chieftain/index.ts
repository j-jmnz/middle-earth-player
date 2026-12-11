// Rules: rr.shadow-effects, rr.search, rr.attachment-cards, wor.guarded-x (data/rules/entries.json). The verbs of the player cards of Blood in the Isen, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { attachFromCollection } from "./collection.ts";
import { leaveGuard } from "./guard.ts";
import { turnShadowFaceup } from "./shadow.ts";

/** The verbs of this folder, listed in the family manifest. */
export const CHIEFTAIN_VERBS = ["TurnShadowFaceup", "AttachFromCollection", "LeaveGuard"] as const;

/** Runs a verb of this folder, or returns null when the instruction is not one of them. */
export function runChieftain(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "TurnShadowFaceup":
      return turnShadowFaceup(state, instruction, focus);
    case "AttachFromCollection":
      return attachFromCollection(state, instruction, focus, ctx, steps);
    case "LeaveGuard":
      return leaveGuard(state, focus);
    default:
      return null;
  }
}
