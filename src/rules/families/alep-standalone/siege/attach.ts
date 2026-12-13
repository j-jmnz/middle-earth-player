// Rules: alep.multiple-stages (data/rules/entries.json); ledger lines 502017:A:2, 502024:A:1, 502026:A:1, 502027:A:1, 502032:A:2. What a card puts on a main quest: a bar on its damage, the token that shields it, an attachment.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { type ScenarioState, updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import type { Focus } from "../../index.ts";
import { stagesOf, type StageRef } from "./refs.ts";

/** The main quest cards the reference names, with no pick to ask (`chosen` names none here). */
function questsOf(state: ScenarioState, ref: StageRef, focus: Focus): string[] {
  return (stagesOf(state, ref, focus) ?? []).flatMap((index) => state.siege?.stages[index]?.quest ?? []);
}

/** BarMainQuestDamage: the main quest cannot take damage until the stage choice of the next round lifts the bar. */
export function barMainQuestDamage(state: ScenarioState, instruction: InstructionOf<"BarMainQuestDamage">, focus: Focus): ScenarioState {
  const bars = questsOf(state, instruction.quest as StageRef, focus).map((id) => ({ instanceId: id, sourceId: focus.sourceId ?? id, stat: "cannotTakeDamage" as const, amount: 1, until: "endOfGame" as const }));
  return bars.length === 0 ? state : { ...state, modifiers: [...state.modifiers, ...bars] };
}

/** ShieldMainQuest: the main quest holds one resource token, which pays for one point of the next damage it would take; it holds no second token. */
export function shieldMainQuest(state: ScenarioState, instruction: InstructionOf<"ShieldMainQuest">, focus: Focus): ScenarioState {
  let next = state;
  for (const id of questsOf(state, instruction.quest as StageRef, focus)) {
    const card = next.cards[id];
    if (!card || card.resources > 0) continue;
    next = { ...updateCard(next, id, { resources: 1 }), modifiers: [...next.modifiers, { instanceId: id, sourceId: focus.sourceId ?? id, stat: "resourceShield" as const, amount: 1, until: "endOfGame" as const }] };
  }
  return next;
}

/** AttachToMainQuest: the source attaches to the main quest (with `withoutCopy`, the eastmost one that holds no copy of the source's title) and is no longer in its zone; it stays where it is when there is none. */
export function attachToMainQuest(state: ScenarioState, instruction: InstructionOf<"AttachToMainQuest">, focus: Focus): ScenarioState {
  const source = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!source) return state;
  // `withoutCopy` looks along every stage from the east, the others at the stage the reference names.
  const quests = questsOf(state, instruction.withoutCopy === true ? "each" : (instruction.quest as StageRef), focus).reverse();
  const quest = instruction.withoutCopy === true ? quests.find((id) => !(state.cards[id]?.attachments ?? []).some((other) => state.cards[other]?.code === source.code)) : quests[0];
  if (!quest) return state;
  return updateCard(attachTo(moveCard(state, source.id, { zone: "attached" }), source.id, quest), source.id, { face: "up", controller: null });
}
