// Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505035:B:1, 505037:B:3.
// The events The Mirror of Galadriel's Commanders hear that the engine does not announce elsewhere: resources placed on an enemy engaged with a player (`resourcesPlacedOnEnemy`) and archery damage assigned by a player (`archeryAssigned`). The
// engine calls these only while `state.mirror` is set, so a game of another scenario never reads them.
import type { Cause } from "../../../core/cause.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { playerSource } from "../../quest/threat.ts";
import { queueEvent } from "../../../windows/queue.ts";

/** The encounter card whose effect exhausts a card, while a game of The Mirror of Galadriel runs (an `exhausted` event notes it as `other`: Tookish Defenders' Response is for "you exhaust", 506063:A:2); undefined for a player's own exhaust and in any other scenario. */
export function exhaustedBy(state: ScenarioState, sourceId: string | null, ctx: ReduceContext): string | undefined {
  const source = state.mirror && sourceId ? state.cards[sourceId] : undefined;
  return source && !playerSource(state, sourceId, ctx) ? source.id : undefined;
}

/** `count` resources went on the card: an enemy engaged with a player announces it, the player the seat and the amount the event's X. */
export function resourcesPlaced(state: ScenarioState, id: string, count: number): ScenarioState {
  const card = state.cards[id];
  return card && card.zone === "engaged" && card.controller != null && count > 0 ? queueEvent(state, { trigger: "resourcesPlacedOnEnemy", seat: card.controller, cardId: id, amount: count }) : state;
}

/** Each player that assigned archery damage to characters they control announces the amount (`archeryAssigned`, seat and amount). */
export function archeryAssigned(state: ScenarioState, bySeat: ReadonlyMap<number, number>): ScenarioState {
  let next = state;
  for (const [seat, amount] of bySeat) if (amount > 0) next = queueEvent(next, { trigger: "archeryAssigned", seat, amount });
  return next;
}

/** A card effect (a cause that names an effect record, not a rule such as the refresh phase or a failed quest) raised the seat's threat: `threatRaisedByEffect` announces it, only while `state.mirror` is set (The Boss, 506071:B:1). */
export function raisedByEffect(state: ScenarioState, seat: number, cause: Cause): ScenarioState {
  return state.mirror && "effect" in cause ? queueEvent(state, { trigger: "threatRaisedByEffect", seat }) : state;
}

/** Progress went on the main quest (a Defense stage's excess Threat, or a retreat's excess): `progressPlacedOnMain` carries the amount that stayed on the stage (0 when the stage advanced), heard by Organized Defense (506067:A:2). */
export function placedOnMain(state: ScenarioState, stageId: string, before: number): ScenarioState {
  const stage = state.cards[stageId];
  const placed = state.questStage === stageId && stage ? stage.progress - before : 0;
  return placed > 0 ? queueEvent(state, { trigger: "progressPlacedOnMain", seat: null, amount: placed }) : state;
}
