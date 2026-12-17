// Rules: alep.multiple-stages, alep.west-and-east, alep.faq-the-siege-of-erebor (data/rules/entries.json). What The Siege of Erebor changes in the rules the core runs, and the conditions, amounts and pools its records read. Every function stops at `state.siege`.
import type { Amount, Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import type { AmountScope } from "../../../interpret/amounts.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { enemiesAt, seatsAt, siegeHeadOf, stageIndexes, stageIndexOf } from "./areas.ts";
import { attackerOf, stageOfCard } from "./refs.ts";

/** The code of Hold the North. */
export const HOLD_THE_NORTH = "502006";

/** The progress tokens on Hold the North that win the game, with fewer enemies in play than stages (502006:A:2). */
export const HOLD_GOAL = 8;

/** The enemies in play: in a staging area or engaged with a player. */
export function enemiesInPlay(state: ScenarioState, ctx: ReduceContext): number {
  const staged = (state.siege?.stages ?? []).flatMap((_, index) => enemiesAt(state, index, ctx));
  const engaged = livingSeats(state).flatMap((seat) => state.seats[seat]?.engaged ?? []);
  return new Set([...staged, ...engaged]).size;
}

/** Whether fewer enemies are in play than stages: the second half of Hold the North's win (502006:A:2). */
export function fewerEnemiesThanStages(state: ScenarioState, ctx: ReduceContext): boolean {
  return enemiesInPlay(state, ctx) < stageIndexes(state).length;
}

// The damage a main quest holds at the least to be abandoned: the base and the amount for each player of a record's condition `damageAtLeast`.
const limitOf = (state: ScenarioState, condition: Extract<Condition, { kind: "siege" }>): number => (condition.base ?? 0) + (condition.perPlayer ?? 0) * livingSeats(state).length;

/** The damage that abandons a main quest, read from the record of the side of Eastern Assault the game plays (502007:A:2, or B:2 on Easy): null outside The Siege of Erebor or without the record. */
export function damageLimit(state: ScenarioState, effects: readonly Effect[]): number | null {
  if (!state.siege) return null;
  const record = effects.find((effect) => effect.id === (state.siege?.easy ? "502007:triggered:2" : "502007:triggered:1"));
  return record?.condition?.kind === "siege" && record.condition.is === "damageAtLeast" ? limitOf(state, record.condition) : null;
}

// The stage the answered event's card lies at, compared with the source's.
function sameStage(state: ScenarioState, scope: Scope): boolean {
  const mine = stageOfCard(state, scope.sourceId);
  return mine != null && mine === stageOfCard(state, scope.subject ?? null);
}

/** The condition `siege` of the records, or null for any other. */
export function siegeCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "siege") return null;
  const siege = state.siege;
  if (!siege) return false;
  const open = stageIndexes(state);
  switch (condition.is) {
    case "easy":
      return siege.easy;
    case "onlyErebor":
      return open.length === 1 && siege.stages[open[0] ?? 0]?.num === 5;
    case "fewerEnemiesThanStages":
      return fewerEnemiesThanStages(state, ctx);
    case "questedHere": {
      // The event is heard once for each player at the stage that quested; the lowest seat of the stage answers for it.
      const at = scope.eventSeat == null ? null : (siege.at[scope.eventSeat] ?? null);
      return at != null && at === stageOfCard(state, scope.sourceId) && siegeHeadOf(state, scope.eventSeat ?? 0) === scope.eventSeat;
    }
    case "damageAtLeast": {
      const quest = scope.subject ? state.cards[scope.subject] : undefined;
      return quest != null && siege.stages.some((stage) => stage.quest === quest.id) && quest.damage >= limitOf(state, condition);
    }
    case "subjectHere":
      return sameStage(state, scope);
    case "damageToHere": {
      const mine = stageOfCard(state, scope.sourceId);
      return mine != null && scope.subject != null && siege.stages[mine]?.quest === scope.subject;
    }
    case "selfDamageAtLeast":
      return (scope.sourceId ? state.cards[scope.sourceId]?.damage ?? 0 : 0) >= (condition.base ?? 0);
    case "westOfHere": {
      const from = stageOfCard(state, condition.card === "attacker" ? attackerOf(state, scope.sourceId) : scope.sourceId);
      return from != null && open.some((index) => index < from);
    }
    case "eastOfHere": {
      const from = stageOfCard(state, scope.sourceId);
      return from != null && open.some((index) => index > from);
    }
    case "damagedHere": {
      const from = stageOfCard(state, scope.sourceId);
      return from != null && (state.cards[siege.stages[from]?.quest ?? ""]?.damage ?? 0) > 0;
    }
    case "stageInPlay":
      return open.some((index) => state.cards[siege.stages[index]?.quest ?? ""]?.code === condition.code);
    // The seat that triggers the record is held to the stage by the trigger bar (siegeTriggerBar), which knows the seat.
    case "actorHere":
      return true;
    case "noEnemiesEastmost": {
      const last = open.at(-1);
      return last != null && enemiesAt(state, last, ctx).length === 0;
    }
    default:
      return null;
  }
}

/** The amounts `siegeStage` (the number of the main quest at the stage of the source) and `siegeCopies` (the other copies of the source's title in the staging area of its stage), or null for any other. */
export function siegeAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope): number | null {
  if (!state.siege || (!amount.siegeStage && !amount.siegeCopies)) return null;
  const index = stageOfCard(state, scope.sourceId) ?? state.siege.at[scope.actor] ?? 0;
  const stage = state.siege.stages[index];
  if (amount.siegeStage) return stage?.num ?? 0;
  const code = scope.sourceId ? state.cards[scope.sourceId]?.code : undefined;
  return (stage?.staging ?? []).filter((id) => id !== scope.sourceId && state.cards[id]?.code === code).length;
}

/** The pool of a pick at any stage (`atAnyStage`: every staging area and every engaged enemy) or at the stage of the source (`atSourceStage`: the staging area and active location of the viewed stage, and the enemies engaged with its players, whoever acts); the pick's own filters narrow it. Null for any other pick. */
export function siegePool(state: ScenarioState, spec: PickSpec, sourceId: string | null = null): string[] | null {
  if (!state.siege || (spec.atAnyStage !== true && spec.atSourceStage !== true)) return null;
  if (spec.atSourceStage === true) {
    // A character or a player at the stage of the source is a seat filter (the pick reads the seats at the stage), not a pool of staging cards.
    if (spec.type === "character" || spec.type === "hero" || spec.type === "ally" || spec.type === "player") return null;
    // The stage of the source card; with none (a source outside every stage) the viewed stage.
    const own = stageOfCard(state, sourceId);
    if (own != null) {
      const stage = state.siege.stages[own];
      return [...new Set([...(stage?.staging ?? []), ...(stage?.active ? [stage.active] : []), ...seatsAt(state, own).flatMap((seat) => state.seats[seat]?.engaged ?? [])])];
    }
    const viewed = state.viewSeat == null ? null : stageIndexOf(state, state.viewSeat);
    const engaged = viewed == null ? [] : seatsAt(state, viewed).flatMap((seat) => state.seats[seat]?.engaged ?? []);
    return [...new Set([...state.staging, ...(state.activeLocation ? [state.activeLocation] : []), ...engaged])];
  }
  const staged = state.siege.stages.flatMap((stage) => stage.staging);
  const here = state.viewSeat != null ? state.staging : [];
  return [...new Set([...staged, ...here, ...livingSeats(state).flatMap((seat) => state.seats[seat]?.engaged ?? [])])];
}

/** The settle sweep: Hold the North with its tokens, and fewer enemies in play than stages, tells the table (the record of its line wins the game). */
export function siegeSweep(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!state.siege || state.siege.stages.length === 0 || state.stageCleared) return state;
  const hold = Object.values(state.cards).find((card) => card.code === HOLD_THE_NORTH && card.zone === "modeCard");
  if (!hold || hold.progress < HOLD_GOAL || !fewerEnemiesThanStages(state, ctx)) return state;
  if ((state.pendingEvents ?? []).some((event) => event.trigger === "holdTheNorthHeld")) return state;
  // Its effects are still resolving (an event frame for the win, or the Forced effect of Hold the North itself): the sweep waits, or it would queue the win again before the frames ran.
  if (state.stack.some((frame) => frame.cardId === hold.id || (frame.data.kind === "event" && frame.data.event.trigger === "holdTheNorthHeld"))) return state;
  return queueEvent(state, { trigger: "holdTheNorthHeld", seat: null, cardId: hold.id });
}

/** "Any player at this stage may trigger it" (502009:A:2, 502024:A:1): a record that holds the condition `actorHere` is offered only to the players at the stage of its card. Null for any other record. */
export function siegeTriggerBar(state: ScenarioState, effect: Effect, sourceId: string, seat: number): string | null {
  if (!state.siege || effect.anyPlayer !== true) return null;
  const holdsHere = (condition: Condition | undefined): boolean => condition != null && ((condition.kind === "siege" && condition.is === "actorHere") || (condition.kind === "all" && condition.conditions.some(holdsHere)));
  if (!holdsHere(effect.condition)) return null;
  const at = stageOfCard(state, sourceId);
  return at != null && state.siege.at[seat] !== at ? "Only a player at the stage of this card may trigger it." : null;
}
