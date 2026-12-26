// Rules: faq.commit-at-once, rr.step-3-2, ltp.commit-characters, rr.cannot (data/rules/entries.json).
//
// "A player commits all characters he wishes to commit to a quest at once", then uses the Responses to that commit, and "the next player has the opportunity to commit": each seat commits once in a quest phase, in player order.
// `ScenarioState.commits` holds the seats whose turn to commit is over, until the commit step ends. An effect that commits a character (CommitToQuest) is not a player's commit and is never held back here.
import type { ScenarioState } from "../core/state.ts";

/** The first player token is about to move: in the commit step the player it leaves is kept, since the step's order is the one it opened with (an effect that moves the token, or its player eliminated). */
export const noteOpener = (state: ScenarioState): ScenarioState => (state.mode === "questCommit" && state.commitOpener == null ? { ...state, commitOpener: state.firstPlayer } : state);

/** The seat's commit is noted: its turn to commit is over, and so is that of each seat before it in the step's order, which had its opportunity. */
export function noteCommit(state: ScenarioState, seat: number): ScenarioState {
  const place = (one: number) => (one - (state.commitOpener ?? state.firstPlayer) + state.seatCount) % state.seatCount;
  const commits = Array.from({ length: state.seatCount }, (_, one) => one).filter((one) => commitClosed(state, one) || place(one) <= place(seat));
  return { ...state, commits };
}

/** True once the seat's turn to commit is over: it has committed, or a seat after it in player order has. */
export const commitClosed = (state: ScenarioState, seat: number): boolean => state.commits?.includes(seat) === true;
