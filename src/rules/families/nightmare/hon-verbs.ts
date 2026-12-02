// Rules: rr.engaged, rr.then (data/rules/entries.json); ledger lines 901903:A:1, 901904:A:1, 902006:A:2.
//
// The verbs of the Heirs of Númenor Nightmare decks that change the state: the progress that moves to the source, the enemy that returns engaged with the acting player, the excess damage that goes to a Ranger objective. The reads are in nightmare/heirs.ts.
import type { Instruction } from "../../../catalog/boundary.ts";

import { hasTrait } from "../../interpret/conditions.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { EngineStep } from "../../core/intents.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { moveEncounter, typeOf } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";
import { excessCardMatches, RANGER_TAG } from "./heirs.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** The enemies in play, in the staging area or engaged: the candidates of PickHighestDefense. */
export function enemiesInPlay(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).type === "enemy")
    .map((card) => card.id);
}

/** MoveProgressToSelf: every progress token on the last picked card goes to the source card, with the progress steps the log shows. */
export function moveProgressToSelf(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const fromId = lastPicked(state) || undefined;
  const toId = focus.sourceId;
  const from = fromId ? state.cards[fromId] : undefined;
  const to = toId ? state.cards[toId] : undefined;
  if (!fromId || !toId || !from || !to || fromId === toId || from.progress <= 0) return state;
  const moved = from.progress;
  steps.push({ kind: "progress", targetId: fromId, amount: -moved, cause: currentCause(steps, UNATTRIBUTED) });
  steps.push({ kind: "progress", targetId: toId, amount: moved, cause: currentCause(steps, UNATTRIBUTED) });
  return updateCard(updateCard(state, fromId, { progress: 0 }), toId, { progress: to.progress + moved });
}

/** ReturnFromDiscardEngaged: the topmost enemy with the Trait in the encounter discard pile (the last put there) enters play engaged with the actor. It is not revealed. The effect counts it as returned. */
export function returnFromDiscardEngaged(state: ScenarioState, instruction: Verb<"ReturnFromDiscardEngaged">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.seats[focus.seat]?.eliminated) return state;
  const found = [...state.encounterDiscard].reverse().find((id) => typeOf(state, id, ctx) === "enemy" && hasTrait(state, id, instruction.trait, ctx));
  if (!found) return state;
  return moveEncounter(state, found, "engaged", focus.seat, ctx, steps);
}

/** ExcessToRanger: the attack in progress sends its excess damage to a Ranger objective in play (defense/excess.ts reads it). The Ranger objective the defending player picked just before takes it; with none picked the tag stands and the first one found takes it. */
export function excessToRanger(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!state.pendingAttack) return state;
  const picked = lastPicked(state) || undefined;
  const card = picked ? state.cards[picked] : undefined;
  const ranger = card != null && inPlay(card.zone) && excessCardMatches(printedOf(ctx.cards, card.code), RANGER_TAG);
  return { ...state, pendingAttack: { ...state.pendingAttack, excessToCard: RANGER_TAG, ...(ranger && picked ? { excessToCardId: picked } : {}) } };
}
