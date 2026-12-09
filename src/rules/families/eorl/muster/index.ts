// Rules: rr.search, rr.resource-match, rr.constant-ability (data/rules/entries.json). The verbs of the player cards of Mustering of the Rohirrim, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
// `PrintedSphere` and `FlipWhenUnengaged` are markers of constants: the first is read where a card's spheres are (costs/pay.ts), the second by the settle sweep (flip.ts).
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../index.ts";
import { takeAttachmentFromCollection } from "./collection.ts";

/** The verbs of this folder that `run` answers, listed in the family manifest. */
export const MUSTER_VERBS = ["TakeAttachmentFromCollection"] as const;

/** Runs a verb of this folder, or returns null when the instruction is not one of them. */
export function runMuster(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext): ScenarioState | null {
  return instruction.verb === "TakeAttachmentFromCollection" ? takeAttachmentFromCollection(state, instruction, focus, ctx) : null;
}
