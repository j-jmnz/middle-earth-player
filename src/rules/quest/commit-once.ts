// Rules: faq.commit-at-once, rr.step-3-2, ltp.commit-characters, rr.cannot (data/rules/entries.json).
//
// "A player commits all characters he wishes to commit to a quest at once", then uses the Responses to that commit, and "the next player has the opportunity to commit": each seat commits once in a quest phase, in player order.
// `ScenarioState.commits` holds the seats whose turn to commit is over, until the commit step ends. An effect that commits a character (CommitToQuest) is not a player's commit and is never held back here.
import type { ScenarioState } from "../core/state.ts";

/**
 * The seat's commit is noted: its turn to commit is over, and so is that of each seat before it in player order, which had its opportunity. The order is read now, so a first player token that moves later
 * in the step (an effect, or its player eliminated) takes the opportunity from no one.
 */
export function noteCommit(state: ScenarioState, seat: number): ScenarioState {
  const place = (one: number) => (one - state.firstPlayer + state.seatCount) % state.seatCount;
  const over = Array.from({ length: state.seatCount }, (_, one) => one).filter((one) => place(one) <= place(seat));
  return { ...state, commits: [...new Set([...(state.commits ?? []), ...over])].sort((a, b) => a - b) };
}

/** True once the seat's turn to commit is over: it has committed, or a seat after it in player order has. */
export const commitClosed = (state: ScenarioState, seat: number): boolean => state.commits?.includes(seat) === true;
