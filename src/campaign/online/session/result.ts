// How the game ended, told once to the room (docs/architecture.md, Room server, Game ends): the room reads no intent, so the seat's device says won or lost when its confirmed table is over, with the loss's
// closed word and the round. The room keeps the first seat's word for the statistics only (rooms/ends.ts) and shows it to nobody. A room that sent no `RoomView.results` (an older room) is told nothing.
import { lossCauseOf } from "../../../../stats/loss-cause.ts";
import { MAX_RESULT_ROUNDS, type ClientMessage } from "../protocol/index.ts";
import { caughtUp } from "./table.ts";
import type { Session } from "./types.ts";

/** The `result` message this session sends now, or null: a seat of a room that reads results, caught up on the log, whose confirmed table is won or lost and was not told yet. */
export function resultMessage(s: Session): Extract<ClientMessage, { type: "result" }> | null {
  const table = s.confirmed;
  if (s.resultSent || s.seat === null || !s.up || !s.joined || s.room?.results !== true || !table || !caughtUp(s)) return null;
  if (!table.lost && !table.stageCleared) return null;
  const rounds = Math.min(MAX_RESULT_ROUNDS, Math.max(0, table.round));
  return table.lost ? { type: "result", result: "lost", cause: lossCauseOf(table.lossReason ?? ""), rounds } : { type: "result", result: "won", cause: null, rounds };
}
