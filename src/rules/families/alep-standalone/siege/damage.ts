// Rules: alep.multiple-stages, alep.west-and-east, alep.abandoning-a-main-quest (data/rules/entries.json). Damage on the main quests of The Siege of Erebor: dealing it to a stage, healing it, dividing it among the stages, and the damage Hold the North counts from the enemies of each staging area.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { placeDamage } from "../../../core/damage.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import { markShort } from "../../../interpret/effect-verbs.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { healDamage } from "../../dreamchaser/heal-cap.ts";
import type { Focus } from "../../index.ts";
import { askMainQuest, stagesOf, type StageRef } from "./refs.ts";
import { stageIndexes } from "./areas.ts";

/** Deals `amount` damage to the main quest at the stage, then tells the table (`damaged`, whose Responses may redirect it; `mainQuestDamaged`, which the state check of Eastern Assault hears after them). A stage with no main quest takes none. */
export function hurtMainQuest(state: ScenarioState, index: number, amount: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const quest = state.siege?.stages[index]?.quest;
  const before = quest ? (state.cards[quest]?.damage ?? 0) : 0;
  if (!quest || amount <= 0) return state;
  const placed = placeDamage(state, quest, amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED));
  const dealt = (placed.cards[quest]?.damage ?? 0) - before;
  if (dealt <= 0) return placed;
  return queueEvent(queueEvent(placed, { trigger: "damaged", seat: null, subject: quest, amount: dealt }), { trigger: "mainQuestDamaged", seat: null, subject: quest, amount: dealt });
}

/** DamageMainQuest: the damage goes to the main quest(s) the reference names; a chosen one asks the acting player first. */
export function damageMainQuest(state: ScenarioState, instruction: InstructionOf<"DamageMainQuest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stages = stagesOf(state, instruction.quest as StageRef, focus);
  if (stages == null) return askMainQuest(state, instruction, focus, steps);
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return stages.reduce((next, index) => hurtMainQuest(next, index, amount, ctx, steps), state);
}

/** HealMainQuest: damage comes off the main quest(s) the reference names (a quest that cannot be healed loses none). */
export function healMainQuest(state: ScenarioState, instruction: InstructionOf<"HealMainQuest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stages = stagesOf(state, instruction.quest as StageRef, focus);
  if (stages == null) return askMainQuest(state, instruction, focus, steps);
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return stages.reduce((next, index) => {
    const quest = next.siege?.stages[index]?.quest;
    return quest ? healDamage(next, quest, amount, ctx).state : next;
  }, state);
}

// The enemies in the staging area of the stage (a card of the type enemy).
function enemiesAt(state: ScenarioState, index: number, ctx: ReduceContext): number {
  return (state.siege?.stages[index]?.staging ?? []).filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy").length;
}

/** DamageByEnemies: each stage's main quest takes as much damage as its staging area holds enemies, from west to east (Hold the North). */
export function damageByEnemies(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // A stage with no enemy deals 0 and still resolves; a quest that should take damage and takes none (barred, canceled) leaves the step short, so what follows "Then" is not attempted (rr.then).
  return stageIndexes(state).reduce((next, index) => {
    const quest = next.siege?.stages[index]?.quest;
    const before = quest ? (next.cards[quest]?.damage ?? 0) : 0;
    const hurt = hurtMainQuest(next, index, enemiesAt(next, index, ctx), ctx, steps);
    return quest && enemiesAt(next, index, ctx) > 0 && (hurt.cards[quest]?.damage ?? 0) <= before ? markShort(hurt, ctx) : hurt;
  }, state);
}

/**
 * SpreadMainQuestDamage: `amount` damage divided among the main quests in play as evenly as possible; the remainder goes where the acting player chooses, one point at a time, a main quest taking no second point of it, and `eastmostAtLeast` of it is
 * assigned to the eastmost first. `taken` (engine use) are the stages that took a point of the remainder already.
 */
export function spreadMainQuestDamage(state: ScenarioState, instruction: InstructionOf<"SpreadMainQuestDamage">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const open = stageIndexes(state);
  const east = open.at(-1);
  if (open.length === 0 || east == null) return state;
  const taken = instruction.taken ?? [];
  const chosenIndex = (state.siege?.stages ?? []).findIndex((stage) => stage.quest != null && stage.quest === focus.chosen);
  // No even share: each point goes where the acting player chooses, a main quest taking any number of them.
  if (instruction.anywhere === true) {
    const only = open.length === 1 ? open[0] : undefined;
    const index = chosenIndex >= 0 ? chosenIndex : only;
    if (index == null) return askMainQuest(state, instruction, focus, steps);
    const next = hurtMainQuest(state, index, only != null ? instruction.amount : 1, ctx, steps);
    return only != null || instruction.amount <= 1 ? next : askMainQuest(next, { ...instruction, amount: instruction.amount - 1 }, { seat: focus.seat, sourceId: focus.sourceId }, steps);
  }
  if (instruction.taken == null) {
    // The even share goes first, then the eastmost's guaranteed point from the rest.
    const base = Math.floor(instruction.amount / open.length);
    let next = base > 0 ? open.reduce((current, index) => hurtMainQuest(current, index, base, ctx, steps), state) : state;
    const rest = instruction.amount - base * open.length;
    if (rest <= 0) return next;
    const mustEast = instruction.eastmostAtLeast != null && base < instruction.eastmostAtLeast;
    if (mustEast) next = hurtMainQuest(next, east, 1, ctx, steps);
    return rest - (mustEast ? 1 : 0) <= 0 ? next : spreadMainQuestDamage(next, { ...instruction, amount: rest - (mustEast ? 1 : 0), taken: mustEast ? [east] : [] }, { seat: focus.seat, sourceId: focus.sourceId }, ctx, steps);
  }
  let next = state;
  let left = instruction.amount;
  let spent = taken;
  if (chosenIndex >= 0 && !taken.includes(chosenIndex)) {
    next = hurtMainQuest(next, chosenIndex, 1, ctx, steps);
    left -= 1;
    spent = [...taken, chosenIndex];
  }
  if (left <= 0) return next;
  const free = open.filter((index) => !spent.includes(index));
  if (free.length === 0) return next;
  const only = free[0];
  if (free.length === 1 && only != null) return hurtMainQuest(next, only, 1, ctx, steps);
  return askMainQuest(next, { ...instruction, amount: left, taken: spent }, focus, steps, free);
}
