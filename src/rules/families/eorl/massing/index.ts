// Rules: rr.engaged, rr.constant-ability, rr.reveal, rr.objective-cards (data/rules/entries.json). The verbs and the settle hook of Mustering of the Rohirrim, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { alliesAttackControllers } from "./ally-attack.ts";
import { massingCheck } from "./check.ts";
import { engageSeatBy } from "./engage-by.ts";
import { shuffleHalfAllies } from "./half-allies.ts";
import { flipMustering, revealMustering } from "./mustering.ts";

/** The verbs of this folder, listed in the family manifest. */
export const MASSING_VERBS = ["EngageSeatBy", "AlliesAttackControllers", "ShuffleHalfAllies", "RevealMustering", "FlipMustering"] as const;

/** Runs a verb of this folder, or returns null when the instruction is not one of them. */
export function runMassing(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "EngageSeatBy":
      return engageSeatBy(state, instruction, focus, ctx, steps);
    case "AlliesAttackControllers":
      return alliesAttackControllers(state, instruction, focus, ctx, steps);
    case "ShuffleHalfAllies":
      return shuffleHalfAllies(state, instruction, focus, ctx, steps);
    case "RevealMustering":
    case "FlipMustering":
      return instruction.verb === "FlipMustering" ? flipMustering(state, focus, ctx, steps) : revealMustering(state, instruction, focus, ctx, steps);
    default:
      return null;
  }
}

/** The settle hook of this folder: the constant check of Massing at the Isen. */
export const massingSettle = massingCheck;
