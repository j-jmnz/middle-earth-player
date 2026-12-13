// Rules: alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors (data/rules/entries.json). The verbs of the Middle-earth Map (src/catalog/families/alep-standalone/regions.ts), run by the alep-standalone family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { damageHostOfPicked } from "./host.ts";
import { moveCurrentRegion } from "./move.ts";
import { attachSetAsideToLastNazgul, resolveShadowEffect, revealBottomOfDiscard } from "./nazgul.ts";
import { placeOnRegion } from "./place.ts";
import { mainQuestProgress, splitRegionProgress } from "./progress.ts";
import { investigateRumors } from "./rumors.ts";
import { assembleMap, placeStartRegion } from "./setup.ts";
import { moveRegionToken, placeRegionTokens, removeRegionTokens } from "./tokens.ts";

/** The verbs of this folder, listed in the family manifest. */
export const REGION_RUNS = ["AssembleMap", "PlaceStartRegion", "PlaceOnRegion", "PlaceRegionTokens", "RemoveRegionTokens", "MoveRegionToken", "MoveCurrentRegion", "InvestigateRumors", "ResolveShadowEffect", "RevealBottomOfDiscard", "AttachSetAsideToLastNazgul", "SplitRegionProgress", "MainQuestProgress", "DamageHostOfPicked"] as const;

/** Runs a verb of the Middle-earth Map, or returns null when the instruction is not one of them. */
export function runRegions(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "AssembleMap":
      return assembleMap(state);
    case "PlaceStartRegion":
      return placeStartRegion(state, focus, ctx, steps);
    case "PlaceOnRegion":
      return placeOnRegion(state, instruction, focus, ctx, steps);
    case "PlaceRegionTokens":
      return placeRegionTokens(state, instruction, focus, steps);
    case "RemoveRegionTokens":
      return removeRegionTokens(state, instruction, focus);
    case "MoveRegionToken":
      return moveRegionToken(state, instruction, focus, steps);
    case "MoveCurrentRegion":
      return moveCurrentRegion(state, instruction, focus, ctx, steps);
    case "InvestigateRumors":
      return investigateRumors(state, instruction, focus, ctx, steps);
    case "ResolveShadowEffect":
      return resolveShadowEffect(state, instruction, focus, ctx, steps);
    case "RevealBottomOfDiscard":
      return revealBottomOfDiscard(state, instruction, focus, ctx, steps);
    case "AttachSetAsideToLastNazgul":
      return attachSetAsideToLastNazgul(state, instruction, ctx);
    case "SplitRegionProgress":
      return splitRegionProgress(state, instruction, ctx, steps);
    case "MainQuestProgress":
      return mainQuestProgress(state, instruction, focus, ctx, steps);
    case "DamageHostOfPicked":
      return damageHostOfPicked(state, instruction, ctx, steps);
    default:
      return null;
  }
}
