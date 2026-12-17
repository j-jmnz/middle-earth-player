// Rules: alep.moves-west-or-east, alep.west-and-east (data/rules/entries.json). "Moves west" and "moves east": a card is added to the nearest staging area still in play to the left or the right of its stage; at the end of the line it does not move.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { inPlay, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { moveEncounter } from "../../encounter/moves.ts";
import { withView } from "../../breaking/areas.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { lastPicked } from "../../../interpret/player-verbs.ts";
import { engagementCostOf } from "../../../quest/quest.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { enemiesAt, stageHead, stageIndexes } from "./areas.ts";
import { attackerOf, stageOfCard, stagesOf } from "./refs.ts";

/** The stage a card at stage `from` moves to going `direction`, or null at the end of the line. */
export function neighborStage(state: ScenarioState, from: number, direction: "west" | "east"): number | null {
  const open = stageIndexes(state);
  return (direction === "west" ? open.filter((index) => index < from).at(-1) : open.find((index) => index > from)) ?? null;
}

/** The card moves to the staging area of the stage `to`, leaving an engagement if it was engaged; it hears that it was added to the staging area. */
export function moveToStage(state: ScenarioState, id: string, to: number): ScenarioState {
  const moved = moveCard(state, id, { zone: "staging", area: stageHead(state, to) });
  return moved === state ? state : queueEvent(moved, { trigger: "addedToStaging", seat: null, cardId: id });
}

/** MoveWestOrEast: the source (or the attacking enemy, or the picked card) moves one stage west or east. */
export function moveWestOrEast(state: ScenarioState, instruction: InstructionOf<"MoveWestOrEast">, focus: Focus): ScenarioState {
  const id = instruction.card === "attacker" ? attackerOf(state, focus.sourceId) : instruction.card === "picked" ? lastPicked(state) : focus.sourceId;
  const from = stageOfCard(state, id ?? null);
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || from == null || (card.zone !== "staging" && card.zone !== "engaged")) return state;
  const to = neighborStage(state, from, instruction.direction);
  return to == null ? state : moveToStage(state, id, to);
}

/** Step of "the enemy with the lowest engagement cost moves west": the enemy of the stage's staging area with the lowest cost goes to stage `to`. `tie` lists the lowest ones when `chosen` is none of them and more than one is (the first player chooses); `moved` is false with no enemy. */
export function moveLowestEnemy(state: ScenarioState, index: number, to: number, chosen: string | undefined, ctx: ReduceContext): { state: ScenarioState; moved: boolean; tie: string[] | null } {
  const enemies = enemiesAt(state, index, ctx);
  const cost = (id: string): number => engagementCostOf(state, state.cards[id] as NonNullable<typeof state.cards[string]>, ctx.cards) ?? 0;
  const lowest = enemies.filter((id) => cost(id) === Math.min(...enemies.map(cost)));
  const pick = chosen != null && lowest.includes(chosen) ? chosen : lowest.length === 1 ? lowest[0] : null;
  if (lowest.length === 0) return { state, moved: false, tie: null };
  if (pick == null) return { state, moved: false, tie: lowest };
  return { state: moveToStage(state, pick, to), moved: true, tie: null };
}

/**
 * MoveLowestWest (Driven by the Eye): starting with the westmost stage, the enemy of its staging area with the lowest engagement cost moves west; the first player chooses among a tie. `from` (engine use) is the stage index the pass
 * has reached, so a choice does not repeat the stages before it.
 */
export function moveLowestWest(state: ScenarioState, instruction: InstructionOf<"MoveLowestWest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let chosen = focus.chosen;
  for (const index of stageIndexes(state).filter((at) => at >= (instruction.from ?? 0))) {
    const to = neighborStage(next, index, "west");
    if (to == null) continue;
    const step = moveLowestEnemy(next, index, to, chosen, ctx);
    chosen = undefined;
    if (step.tie) return askTarget(next, { instruction: { ...instruction, from: index }, seat: next.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, step.tie);
    next = step.state;
  }
  return next;
}

/** AddToStage: the source (or the picked card) is added to the staging area of the stage the reference names, as a card added by an effect: not revealed, and it hears that it entered the staging area. A card already in play that was there moves. */
export function addToStage(state: ScenarioState, instruction: InstructionOf<"AddToStage">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = instruction.card === "self" ? focus.sourceId : lastPicked(state);
  const index = stagesOf(state, instruction.quest, focus)?.[0];
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || index == null) return state;
  const wasInPlay = inPlay(card.zone);
  const placed = withView(state, stageHead(state, index), (view) => moveEncounter(view, id, "staging", focus.seat, ctx, steps));
  return wasInPlay && placed !== state ? queueEvent(placed, { trigger: "addedToStaging", seat: null, cardId: id }) : placed;
}
