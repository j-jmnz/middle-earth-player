// Rules: alep.abandoning-a-main-quest, alep.faq-the-siege-of-erebor (data/rules/entries.json); ledger lines 502007:A:2, 502007:B:2. Abandoning a main quest: the six steps of the rules sheet in one resolution.
// 1 the enemies of its staging area move west, lowest engagement cost first (the first player chooses among a tie); 2 its locations are discarded and every player raises their threat by the number; 3 its players move to the nearest stage west;
// 4 the other encounter cards of the stage and the cards attached to its main quest are removed from the game; 5 the main quest joins the victory display and its Forced effect is heard; 6 play resumes.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState, updateCard } from "../../../core/state.ts";
import { raiseThreat } from "../../../core/threat-dial.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import { engagementCostOf } from "../../../quest/quest.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { stageIndexes } from "./areas.ts";
import { neighborStage, moveToStage } from "./move.ts";
import { stagesOf, type StageRef } from "./refs.ts";

// Step 1: the enemies in the staging area leave it going west one at a time; with a tie the first player chooses. Returns the state asking, or the state with the staging area free of enemies.
function sendEnemiesWest(state: ScenarioState, index: number, instruction: InstructionOf<"AbandonMainQuest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): { state: ScenarioState; asked: boolean } {
  const to = neighborStage(state, index, "west");
  let next = state;
  let chosen = focus.chosen;
  for (let guard = 0; guard < 60 && to != null; guard += 1) {
    const enemies = (next.siege?.stages[index]?.staging ?? []).filter((id) => printedOf(ctx.cards, next.cards[id]?.code ?? "").type === "enemy");
    if (enemies.length === 0) break;
    const cost = (id: string): number => engagementCostOf(next, next.cards[id] as NonNullable<typeof next.cards[string]>, ctx.cards) ?? 0;
    const lowest = enemies.filter((id) => cost(id) === Math.min(...enemies.map(cost)));
    const pick = chosen != null && lowest.includes(chosen) ? chosen : lowest.length === 1 ? lowest[0] : null;
    chosen = undefined;
    if (pick == null) return { state: askTarget(next, { instruction, seat: next.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("alep.abandoning-a-main-quest")) }, lowest), asked: true };
    next = moveToStage(next, pick, to);
  }
  return { state: next, asked: false };
}

/** The quest card of the answered event ("subject"), or of the stage the reference names. */
function targets(state: ScenarioState, instruction: InstructionOf<"AbandonMainQuest">, focus: Focus): number[] {
  if (instruction.quest === "subject") {
    const subject = frameScope(state, focus.seat, focus.sourceId).subject;
    const index = (state.siege?.stages ?? []).findIndex((stage) => stage.quest != null && stage.quest === subject);
    return index >= 0 ? [index] : [];
  }
  return stagesOf(state, instruction.quest as StageRef, focus) ?? [];
}

/** AbandonMainQuest: one resolution, steps 1 to 6. */
export function abandonMainQuest(state: ScenarioState, instruction: InstructionOf<"AbandonMainQuest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const siege = state.siege;
  const index = targets(state, instruction, focus)[0];
  const stage = index == null ? undefined : siege?.stages[index];
  if (!siege || index == null || !stage || stage.gone || stage.quest == null) return state;
  const quest = stage.quest;
  const west = sendEnemiesWest(state, index, instruction, focus, ctx, steps);
  if (west.asked) return west.state;
  let next = west.state;
  // 2: each location of the stage, the active one too, is discarded; every player in the game raises their threat by the number.
  const locations = [...(next.siege?.stages[index]?.staging ?? []), ...(next.siege?.stages[index]?.active ? [next.siege.stages[index].active as string] : [])].filter((id) => printedOf(ctx.cards, next.cards[id]?.code ?? "").type === "location");
  for (const id of locations) next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
  if (locations.length > 0) for (const seat of livingSeats(next)) next = raiseThreat(next, seat, locations.length, steps, ruleCause("alep.abandoning-a-main-quest"));
  // 3: the players at the stage change to the nearest stage west; enemies engaged with them stay engaged, characters committed stay committed.
  const to = neighborStage(next, index, "west");
  if (to != null && next.siege) {
    const at: [number, number] = [next.siege.at[0], next.siege.at[1]];
    for (const seat of livingSeats(next)) if (at[seat] === index) at[seat] = to;
    next = { ...next, siege: { ...next.siege, at } };
  }
  // 4: the other cards of the stage (objectives, side quests) and the attachments of its main quest leave the game.
  const others = [...(next.siege?.stages[index]?.staging ?? []), ...(next.cards[quest]?.attachments ?? [])];
  for (const id of others) next = moveCard(next, id, { zone: "removed" });
  // 5: the stage leaves play; its main quest joins the victory display and its Forced effect is heard.
  if (next.siege) next = { ...next, siege: { ...next.siege, stages: next.siege.stages.map((entry, at) => (at === index ? { ...entry, gone: true as const } : entry)) } };
  next = moveCard(next, quest, { zone: "victory" });
  return queueEvent(next, { trigger: "mainQuestAbandoned", seat: null, subject: quest, cardId: quest });
}

/** Whether a stage is in play (for the sweep that checks Eastern Assault). */
export function stagesLeft(state: ScenarioState): number {
  return stageIndexes(state).length;
}
