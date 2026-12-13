// Rules: mec109.archery, alep.west-and-east (data/rules/entries.json). Archery at a stage of The Siege of Erebor: it is totaled over the cards of the stage (its staging area, the enemies engaged with its players, its main quest) and assigned to its players' characters ("Must be assigned to characters at this stage").
import type { ScenarioState } from "../../../core/state.ts";
import { seatsAt, siegeHeadOf, stageIndexOf, stageOfHead } from "./areas.ts";

/** The cards whose archery counts at the stage of the seat: the staging area, the enemies engaged with the players there and the main quest. */
export function siegeArcheryCards(state: ScenarioState, seat: number): Set<string> {
  const index = stageIndexOf(state, siegeHeadOf(state, seat));
  const stage = stageOfHead(state, seat);
  const engaged = seatsAt(state, index).flatMap((at) => state.seats[at]?.engaged ?? []);
  return new Set([...(state.viewSeat === siegeHeadOf(state, seat) ? state.staging : (stage?.staging ?? [])), ...engaged, ...(stage?.quest ? [stage.quest] : [])]);
}

/** Whether a seat's characters take the archery of the stage of `seat`: the players at that stage. */
export function siegeArcheryRecipient(state: ScenarioState, seat: number, index: number): boolean {
  return state.siege?.at[index] === state.siege?.at[seat];
}
