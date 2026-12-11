// Rules: alep.faq-player-objectives (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1 and the side B lines of the four player objectives.
// Opting in to a player objective: each seat that opts in at the end of Setup (the card's own cost is paid by the instruction before OptIn) is held on the card as a modifier of the flag `optedIn`
// whose amount is the seat number plus 1. Only such a seat uses the Actions and Responses printed on the card's side B ("Player C cannot trigger it, since they did not opt in to it").
import type { Condition, Effect, Instruction } from "../../../catalog/boundary.ts";
import { UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { livingSeats } from "../../core/state.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import { drawMany, type ReduceContext } from "../../interpret/interpret.ts";

/** The seats that opted in to the objective, in seat order. */
export function optedInSeats(state: ScenarioState, objectiveId: string): number[] {
  return state.modifiers.filter((modifier) => modifier.stat === "optedIn" && modifier.instanceId === objectiveId).map((modifier) => modifier.amount - 1).sort((a, b) => a - b);
}

export const optedIn = (state: ScenarioState, objectiveId: string, seat: number): boolean => optedInSeats(state, objectiveId).includes(seat);

/** OptIn: the acting seat opts in to the source objective; a second opt-in of the same seat changes nothing. */
export function optIn(state: ScenarioState, focus: Focus): ScenarioState {
  if (!focus.sourceId || optedIn(state, focus.sourceId, focus.seat)) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: focus.sourceId, sourceId: focus.sourceId, stat: "optedIn", amount: focus.seat + 1, until: "endOfGame" }] };
}

/** DrawForOptedIn: the acting seat, when opted in, draws 1 card for each other seat that opted in. */
export function drawForOptedIn(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!focus.sourceId) return state;
  const seats = optedInSeats(state, focus.sourceId).filter((seat) => livingSeats(state).includes(seat));
  if (!seats.includes(focus.seat)) return state;
  return seats.length > 1 ? drawMany(state, focus.seat, seats.length - 1, steps, UNATTRIBUTED, ctx) : state;
}

/** The condition `optedIn`: the acting seat opted in to the source objective. Null for any other condition. */
export function optedInHolds(state: ScenarioState, condition: Condition, scope: Scope): boolean | null {
  if (condition.kind !== "optedIn") return null;
  return scope.sourceId != null && optedIn(state, scope.sourceId, scope.actor);
}

/** The bar on a player objective's Actions and Responses: a seat that did not opt in cannot use them. */
export function triggerBar(state: ScenarioState, effect: Effect, sourceId: string, seat: number, ctx: ReduceContext): string | null {
  if (effect.timing !== "action" && effect.timing !== "response") return null;
  const source = state.cards[sourceId];
  if (!source || printedOf(ctx.cards, source.code).type !== "player-objective") return null;
  return optedIn(state, sourceId, seat) ? null : "Only a player who opted in to that objective can use it";
}

export type OptInVerb = Extract<Instruction, { verb: "OptIn" | "DrawForOptedIn" }>;
