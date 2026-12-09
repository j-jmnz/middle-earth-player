// Rules: rr.effects, rr.replacement-effects (data/rules/entries.json); ledger lines of Blood in the Isen (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md). The verbs, conditions and amounts of Blood in the Isen, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { damageEachRaiseByTrait, discardAnyCharacters, discardKinds } from "./discard.ts";
import { flipFords, placeFordsTokens, removeFordsTokens } from "./fords.ts";

/** The verbs of this folder, listed in the family manifest. */
export const ISEN_VERBS = ["PlaceFordsTokens", "RemoveFordsTokens", "FlipFords", "DiscardKinds", "DiscardAnyCharacters", "DamageEachRaiseByTrait"] as const;

/** Runs a verb of Blood in the Isen, or returns null when the instruction is not one of them. */
export function runIsen(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "PlaceFordsTokens":
      return placeFordsTokens(state, instruction, focus, ctx, steps);
    case "RemoveFordsTokens":
      return removeFordsTokens(state, instruction, focus, ctx, steps);
    case "FlipFords":
      return flipFords(state, steps);
    case "DiscardKinds":
      return discardKinds(state, instruction, focus, ctx, steps);
    case "DiscardAnyCharacters":
      return discardAnyCharacters(state, focus, steps);
    case "DamageEachRaiseByTrait":
      return damageEachRaiseByTrait(state, instruction, focus, ctx, steps);
    default:
      return null;
  }
}
