// Rules: rr.attachment-cards, rr.guarded, rr.blank, rr.step-6-8-1 (data/rules/entries.json). The conditions `onDial` and `canAttachToDial` are read in dial.ts.
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { chooseFirstTaker } from "./before-active.ts";
import { attachToDial, detachFromDial, dialCondition, removeSetAside } from "./dial.ts";
import { attachSourceTo, guardWith } from "./play.ts";
import { answerQuestProgress } from "./quest.ts";
import { declareAttack, healAmong } from "./verbs.ts";

// The verbs src/catalog/families/attachments.ts adds, for attachments on enemies, locations, quests and threat dials: Traps, Guarded, played unattached. Null when the verb is not one of them.
// PlayInto and Guarded are constants the engine reads when the card is played (attachments/play.ts): run alone they do nothing.
export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "PlayInto":
    case "Guarded":
      return state;
    case "AttachToDial":
      return attachToDial(state, instruction, focus);
    case "DetachFromDial":
      return detachFromDial(state, instruction, focus);
    case "RemoveSetAside":
      return removeSetAside(state, instruction);
    case "AttachSourceTo":
      return attachSourceTo(state, instruction, focus, ctx);
    case "GuardWith":
      return guardWith(state, instruction, focus, ctx, steps);
    case "HealAmong":
      return healAmong(state, instruction, focus, ctx, steps);
    case "ChooseAttackers":
      return declareAttack(state, instruction, focus, ctx, steps);
    case "QuestProgressFirst":
      return answerQuestProgress(state, instruction.first, focus.sourceId);
    case "PlaceBeforeActive":
      return chooseFirstTaker(state, instruction, focus, ctx, steps);
    default:
      return null;
  }
}

export const manifest: RulesFamily = { name: "attachments", condition: (state, condition, scope) => dialCondition(state, condition, scope.actor), verbs: ["PlayInto", "Guarded", "AttachToDial", "DetachFromDial", "RemoveSetAside", "AttachSourceTo", "GuardWith", "HealAmong", "ChooseAttackers", "QuestProgressFirst", "PlaceBeforeActive"], run };
