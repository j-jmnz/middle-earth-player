// Rules: alep.multiple-stages (data/rules/entries.json). Which stage an instruction of The Siege of Erebor means: "this stage" of the card whose effect it is (or of the acting player), the eastmost stage, every stage, a main quest by name, or the one the player chooses.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { askTarget } from "../../../windows/choices.ts";
import { topFrame } from "../../../windows/windows.ts";
import type { Focus } from "../../index.ts";
import { siegeAreaHeadOf, siegeHeadOf, stageIndexes, stageIndexOf } from "./areas.ts";

/** What a verb means by "the main quest": the quest of the stage of the source ("this"), the eastmost, each, the one with a code, or the one the acting player chooses. */
export type StageRef = "this" | "eastmost" | "each" | "chosen" | "actor" | { readonly code: string };

/** The stage index of a card (its staging area, active location, quest, engagement or host), or null with none. */
export function stageOfCard(state: ScenarioState, id: string | null): number | null {
  const head = id == null ? null : siegeAreaHeadOf(state, id);
  return head == null ? (id == null ? null : (state.siege?.last?.[id] ?? null)) : stageIndexOf(state, head);
}

/** The attacking enemy: the one of the attack in progress, else the source of the after-attack frame an `AfterAttack` leaves (the attack has ended there); outside both, no card. */
export function attackerOf(state: ScenarioState, sourceId: string | null): string | null {
  if (state.pendingAttack) return state.pendingAttack.enemyId;
  const data = topFrame(state)?.data;
  return sourceId != null && data?.kind === "effect" && data.effectId.endsWith(":afterAttack") ? sourceId : null;
}

/** The stage index "this stage" is for the instruction: the stage of its source card, else the stage the acting player is at. */
export function thisStage(state: ScenarioState, focus: Focus): number {
  return stageOfCard(state, focus.sourceId) ?? stageIndexOf(state, siegeHeadOf(state, focus.seat));
}

/** The stage indexes a reference names, west to east. A `chosen` reference is the choice already made (`focus.chosen`, a quest card id) or null: the verb then asks. */
export function stagesOf(state: ScenarioState, ref: StageRef, focus: Focus): number[] | null {
  const open = stageIndexes(state);
  if (ref === "each") return open;
  if (ref === "eastmost") return open.slice(-1);
  if (ref === "actor") return [stageIndexOf(state, siegeHeadOf(state, focus.seat))];
  if (ref === "this") return open.includes(thisStage(state, focus)) ? [thisStage(state, focus)] : [];
  if (ref === "chosen") {
    const index = (state.siege?.stages ?? []).findIndex((stage) => stage.quest != null && stage.quest === focus.chosen);
    return index >= 0 ? [index] : open.length === 1 ? open : null;
  }
  return open.filter((index) => state.cards[state.siege?.stages[index]?.quest ?? ""]?.code === ref.code);
}

/** The state asking the acting player to choose a main quest, with the instruction that asks put back with the choice (askTarget). */
export function askMainQuest(state: ScenarioState, instruction: InstructionOf<"DamageMainQuest" | "HealMainQuest" | "SpreadMainQuestDamage">, focus: Focus, steps: EngineStep[], among?: readonly number[]): ScenarioState {
  const quests = (among ?? stageIndexes(state)).flatMap((index) => state.siege?.stages[index]?.quest ?? []);
  return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, quests);
}
