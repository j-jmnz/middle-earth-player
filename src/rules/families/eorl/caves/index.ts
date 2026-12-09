// Rules: alep.cave, alep.caves-map-setup, alep.clues (data/rules/entries.json). The verbs of The Glittering Caves, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { setUpClues } from "./clue-setup.ts";
import { flipHelm, moveHelm } from "./helm.ts";
import { movePlayerToken } from "./move.ts";
import { distributeCaveProgress } from "./progress.ts";
import { attachHorn, completeSearch, removeProgressFromCave, searchThisCave } from "./search.ts";
import { setUpCavesMap } from "./setup.ts";

/** The verbs of this folder, listed in the family manifest. */
export const CAVES_VERBS = ["SetUpCavesMap", "SetUpClues", "MovePlayerToken", "SearchThisCave", "CompleteSearch", "AttachHornToUndamaged", "RemoveProgressFromCave", "DistributeCaveProgress", "MoveHelm", "FlipHelm"] as const;

/** Runs a verb of The Glittering Caves, or returns null when the instruction is not one of them. */
export function runCaves(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "SetUpCavesMap":
      return setUpCavesMap(state, focus, ctx, steps);
    case "SetUpClues":
      return setUpClues(state, focus, ctx, steps);
    case "MovePlayerToken":
      return movePlayerToken(state, instruction, focus, ctx, steps);
    case "SearchThisCave":
      return searchThisCave(state, focus, ctx, steps);
    case "CompleteSearch":
      return completeSearch(state, focus, ctx);
    case "AttachHornToUndamaged":
      return attachHorn(state, instruction);
    case "RemoveProgressFromCave":
      return removeProgressFromCave(state, instruction, focus);
    case "DistributeCaveProgress":
      return distributeCaveProgress(state, instruction, focus, ctx, steps);
    case "MoveHelm":
      return moveHelm(state, instruction, focus, steps);
    case "FlipHelm":
      return flipHelm(state, instruction);
    default:
      return null;
  }
}
