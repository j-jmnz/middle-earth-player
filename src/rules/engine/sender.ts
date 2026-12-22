// Rules: docs/architecture.md (Engine). In an online game the server puts a seat on each intent and each client asks the engine whether
// that seat may send it. The seat the engine asks is `state.activeSeat`, in every window kind (a window with a `seat` of its own sets `activeSeat` to it; a tied engagement's chooseEnemy window names the engaging seat and asks the
// first player, who is `activeSeat`), and no other seat sends. A local game passes no sender and plays as before. Pure.
import type { PlayerIntent } from "../core/intents.ts";
import type { ScenarioState } from "../core/state.ts";
import { decidingSeat } from "../families/fellsummer/fangs/seat.ts";

/** What an online game adds to a reduce call: the seat the server put on the intent, and whether the room's log holds an agreed proposal to resign before it. */
export type OnlineContext = { sender: number; resignAgreed?: boolean };

/** The seat the engine asks now, or null when the game asks no one: it is lost, won with no Resolution to answer, in no window, or the seat it asks is eliminated. */
export function senderOf(state: ScenarioState): number | null {
  if (state.window == null || asksNoOne(state)) return null;
  if (state.seats[state.activeSeat]?.eliminated) return null;
  return decidingSeat(state, state.activeSeat);
}

/** The game is lost, or won with no Resolution to answer: it offers no intent. The one place this is written (`legalIntents` and `senderOf` use it). */
export function asksNoOne(state: ScenarioState): boolean {
  return state.lost || (state.stageCleared && state.window?.kind !== "resolution");
}

/** Whether the open window is the seat's: the table shows it the question and the session lets it answer. */
export function isWindowOf(state: ScenarioState, seat: number): boolean {
  return senderOf(state) === seat;
}

/** The reason an online intent is refused before the rules read it, or null. A Resign is the table's: either seat sends it, once the room's log holds the other player's OK. */
export function senderRefusal(state: ScenarioState, intent: PlayerIntent, online: OnlineContext): string | null {
  if (intent.type === "Resign") return online.resignAgreed === true ? null : "Resign needs the other player's OK";
  return online.sender === senderOf(state) ? null : "It is not that seat's turn to answer";
}
