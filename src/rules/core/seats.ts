// Rules: alep.bree-landers-player (data/rules/entries.json). Which seats are people's. A game may have a seat no person plays (`ScenarioState.ally`, the Bree-landers of Fangs in the Dark: families/fellsummer/fangs/seat.ts), the last in turn
// order; every helper here answers as for any game when there is none.
import type { ScenarioState } from "./state-types.ts";

/** How many players are people: every seat but one with no player. That seat is the last, so `seats.slice(0, humanSeats(state))` is the players. */
export function humanSeats(state: Pick<ScenarioState, "ally" | "seatCount">): 1 | 2 {
  return state.seatCount === 1 || state.ally === 1 ? 1 : 2;
}

/** "The first player makes all decisions that would normally be made by the Bree-landers player": who answers for `seat`. */
export function decidingSeat(state: Pick<ScenarioState, "ally" | "firstPlayer">, seat: number): number {
  return seat === state.ally ? state.firstPlayer : seat;
}
