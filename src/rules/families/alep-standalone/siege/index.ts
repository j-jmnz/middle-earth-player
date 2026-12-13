// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.abandoning-a-main-quest (data/rules/entries.json). The verbs and hooks of The Siege of Erebor (src/catalog/families/alep-standalone/siege.ts), run by the alep-standalone family (../index.ts):
// one dispatch, the files of this folder hold the rest. Every function stops at `state.siege`, so a game with no stages never reads past it.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { setStage } from "./choose.ts";
import { buildStages, putOutsideStages } from "./setup.ts";
import { abandonMainQuest } from "./abandon.ts";
import { damageByEnemies, damageMainQuest, healMainQuest, spreadMainQuestDamage } from "./damage.ts";
import { addToStage, moveLowestWest, moveWestOrEast } from "./move.ts";
import { attachToMainQuest, barMainQuestDamage, shieldMainQuest } from "./attach.ts";

/** The verbs of this folder, listed in the family manifest. */
export const SIEGE_RUNS = ["BuildStages", "PutOutsideStages", "SetStage", "DamageMainQuest", "HealMainQuest", "SpreadMainQuestDamage", "DamageByEnemies", "AbandonMainQuest", "MoveWestOrEast", "MoveLowestWest", "AddToStage", "BarMainQuestDamage", "ShieldMainQuest", "AttachToMainQuest"] as const;

/** Runs a verb of the stages, or returns null when the instruction is not one of them. */
export function runSiege(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "BuildStages":
      return buildStages(state, focus, ctx, steps);
    case "PutOutsideStages":
      return putOutsideStages(state, instruction);
    case "SetStage":
      return setStage(state, instruction, focus.seat);
    case "DamageMainQuest":
      return damageMainQuest(state, instruction, focus, ctx, steps);
    case "HealMainQuest":
      return healMainQuest(state, instruction, focus, ctx, steps);
    case "SpreadMainQuestDamage":
      return spreadMainQuestDamage(state, instruction, focus, ctx, steps);
    case "DamageByEnemies":
      return damageByEnemies(state, ctx, steps);
    case "AbandonMainQuest":
      return abandonMainQuest(state, instruction, focus, ctx, steps);
    case "MoveWestOrEast":
      return moveWestOrEast(state, instruction, focus);
    case "AddToStage":
      return addToStage(state, instruction, focus, ctx, steps);
    case "MoveLowestWest":
      return moveLowestWest(state, instruction, focus, ctx, steps);
    case "BarMainQuestDamage":
      return barMainQuestDamage(state, instruction, focus);
    case "ShieldMainQuest":
      return shieldMainQuest(state, instruction, focus);
    case "AttachToMainQuest":
      return attachToMainQuest(state, instruction, focus);
    default:
      return null;
  }
}
