// Rules: faq.commit-at-once, rr.step-3-2, ltp.commit-characters, rr.cannot (data/rules/entries.json).
//
// "A player commits all characters he wishes to commit to a quest at once", then uses the Responses to that commit, and "the next player has the opportunity to commit": each seat commits once in a quest phase, in player order.
// `ScenarioState.commits` holds the seats that have, until the commit step ends. An effect that commits a character (CommitToQuest) is not a player's commit and is never held back here.
import type { ScenarioState } from "../core/state.ts";

/** The seat's commit is noted: it has no second one in this commit step. */
export function noteCommit(state: ScenarioState, seat: number): ScenarioState {
  return { ...state, commits: [...(state.commits ?? []), seat] };
}

/** True once the seat has had its opportunity: it has committed, or a seat after it in player order has. */
export function commitClosed(state: ScenarioState, seat: number): boolean {
  if (state.commits == null) return false;
  const place = (one: number) => (one - state.firstPlayer + state.seatCount) % state.seatCount;
  return state.commits.some((one) => place(one) >= place(seat));
}
