// The cue that a decision came to the player (docs/architecture.md, Online session, The decision cue; docs/plans/online-ux.md, 4). Pure: it reads two sessions of one table and the moves that came between them.
// The cue is one event, never a state. It fires when the seat the engine asks changes from the other player's to this player's because of a move of the other player that arrived live. It never fires
// - on a table that is not live (connecting, catching up after a drop, repairing, stopped, over), before or after the move: a replay and a first open are never a cue;
// - for a move of this player's own, an Undo, or a table that asks this player again;
// - while an automatic answer of this player's is in flight (`pending`): the table answers the window by itself, so no decision came.
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import type { Seat } from "../protocol/index.ts";

import type { Move, Session } from "./types.ts";
import { gameOver, statusOf, turnOf } from "./view.ts";

/** A decision that came to this player: the log number that brought it, the other player's seat and the intent of their last move. */
export interface DecisionCue {
  n: number;
  by: Seat;
  intent: PlayerIntent;
}

/** The cue of the step from `before` to `after`, or null. `moves` are the live moves of the other seat or this one that the step brought (the `show` effects' moves). */
export function decisionCue(before: Session, after: Session, moves: readonly Move[]): DecisionCue | null {
  const seat = after.seat;
  if (seat === null || after.applied <= before.applied) return null;
  if (statusOf(before).kind !== "live" || statusOf(after).kind !== "live") return null;
  if (after.pending !== null || gameOver(after)) return null;
  if (turnOf(before) !== "theirs" || turnOf(after) !== "mine") return null;
  const last = moves.findLast((move) => move.seat !== seat);
  return last ? { n: after.applied, by: last.seat, intent: last.intent } : null;
}
