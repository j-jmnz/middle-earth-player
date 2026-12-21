// Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505035:B:1, 505037:B:3.
// The events The Mirror of Galadriel's Commanders hear that the engine does not announce elsewhere: resources placed on an enemy engaged with a player (`resourcesPlacedOnEnemy`) and archery damage assigned by a player (`archeryAssigned`). The
// engine calls these only while `state.mirror` is set, so a game of another scenario never reads them.
import type { ScenarioState } from "../../../core/state.ts";
import { queueEvent } from "../../../windows/queue.ts";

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
