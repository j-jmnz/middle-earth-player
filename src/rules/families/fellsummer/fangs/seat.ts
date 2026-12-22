// Rules: alep.bree-landers-player, alep.bree-landers-deck (data/rules/entries.json). The reads of the Bree-landers player of Fangs in the Dark: a seat of its own (`ScenarioState.ally`), the last in turn
// order, with no hand and no deck of the usual kind. Each helper answers as before in a game with no `ally`. Types only are imported, so core modules call this file without a cycle.
import type { PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState, Seat } from "../../../core/state-types.ts";

export const FANGS_SCENARIO = "fangs-in-the-dark";
export const BREE_OBJECTIVE = "309051";
export const WOLFSBANE_JACK = "309052";
export const BREE_SET = "Bree-landers";

/** How many players are people: every seat but the Bree-landers'. The Bree-landers' seat is the last, so `seats.slice(0, humanSeats(state))` is the players. */
export function humanSeats(state: Pick<ScenarioState, "ally" | "seatCount">): 1 | 2 {
  return state.seatCount === 1 || state.ally === 1 ? 1 : 2;
}

/** "The first player makes all decisions that would normally be made by the Bree-landers player": who answers for `seat`. */
export function decidingSeat(state: Pick<ScenarioState, "ally" | "firstPlayer">, seat: number): number {
  return seat === state.ally ? state.firstPlayer : seat;
}

/** "The Bree-landers player's threat and threat elimination level are always considered to be equal to those of the first player": the dial is a copy of the first player's. */
export function mirrorThreat(state: ScenarioState): ScenarioState {
  if (state.ally == null) return state;
  const own = state.seats[state.ally];
  const threat = state.seats[state.firstPlayer]?.threat;
  if (!own || threat == null || own.threat === threat) return state;
  const seats: [Seat, Seat, ...Seat[]] = [state.seats[0], state.seats[1], ...state.seats.slice(2)];
  seats[state.ally] = { ...own, threat };
  return { ...state, seats };
}

/** The first player token on `seat`, which the caller has checked is a player's. */
export function withFirstPlayer(state: ScenarioState, seat: number): ScenarioState {
  return mirrorThreat({ ...state, firstPlayer: seat });
}

/** "When an effect would make it the first player, the first player token instead passes to the next player in turn order": the seat that takes it in place of `seat`. */
export function firstPlayerInstead(state: ScenarioState, seat: number): number {
  if (seat !== state.ally) return seat;
  for (let step = 1; step < state.seatCount; step += 1) {
    const next = (seat + step) % state.seatCount;
    if (!state.seats[next]?.eliminated) return next;
  }
  return state.firstPlayer;
}

/** Whether no person is left among these living seats: the Bree-landers alone play no game. */
export function noPlayerLeft(state: ScenarioState, living: readonly number[]): boolean {
  return living.every((seat) => seat === state.ally);
}

/** The Bree-landers player has no hand, so it takes no mulligan: the patch that counts it as having answered. Empty in every other game. */
export function handlessPasses(state: ScenarioState): Partial<Pick<ScenarioState, "passed">> {
  return state.ally == null ? {} : { passed: [state.ally] };
}

/** "Wolfsbane Jack and cards from the Bree-landers deck are considered to be player cards." The Bree-landers objective is neither. */
export function isBreeLanderCard(printed: Pick<PrintedCard, "code" | "encounterSet">): boolean {
  return printed.encounterSet === BREE_SET && printed.code !== BREE_OBJECTIVE;
}
