// The room's logic as one pure function (docs/architecture.md, Room server, The pure room): a state and an input in, a new state and a list of effects out. It reads no clock, draws no random number and does no
// I/O: the shell passes the time, and a seed and a code for a request that opens a room. The effects come back in the order the shell applies them: every store first, then the rest as the handlers made them.
import { onChatBan } from "./chat.ts";
import { withCount } from "./count.ts";
import { endOfStep, tell } from "./ends.ts";
import { forAudience } from "./audience.ts";
import { onMessage } from "./messages.ts";
import { onAccount, onClosed, onRowAnswer, onTicket, connect } from "./join.ts";
import { markHostAway, markSeatsAway, nextDeadline, onAlarm } from "./lifetime.ts";
import type { Effect, Result, RoomInput, RoomState, StoreOp } from "./types.ts";
import { allSockets, roomMessage, rowOf, sameRow, send } from "./view.ts";

export type { Effect, Result, RoomInput, RoomState } from "./types.ts";
export { EMPTY_ROOM } from "./types.ts";

function route(room: RoomState, input: RoomInput, now: number): Result {
  switch (input.type) {
    case "connect":
      return connect(room, input.socket, input.ticket, input.code, input.seed, now, { counts: input.counts === true, phrases: input.phrases === true, results: input.results === true, burglar: input.burglar === true, mirror: input.mirror === true, resources: input.resources === true });
    case "message":
      return onMessage(room, input.socket, input.text, now);
    case "ticket":
      return onTicket(room, input.socket, input.answer, now);
    case "rowAnswer":
      return onRowAnswer(room, input.code, input.outcome.ok, input.outcome.ok ? null : input.outcome.reason, now);
    case "closed":
      return onClosed(room, input.socket);
    case "alarm":
      return onAlarm(room, now);
    case "account":
      return onAccount(room, input.publicId, input.reason);
    case "chatBan":
      return onChatBan(room, input.publicId, input.ban, now);
  }
}

/** What follows from the new state whatever the input was: the game's end told when the step ended it, the head stored when it changed, the room's row written when it changed, the alarm set for the nearest deadline (the last move moves it at most once an hour), and the stores first. */
function finish(before: RoomState, out: Result, now: number): Result {
  // The count follows who is connected too: a seat whose last socket closed cancels it, and a seat that came back with both Ready marks still set starts it again. The seats are told when the stamp changed (a close sends only the presence).
  const counted = withCount(out.room, now);
  const recount = counted.head?.dealAt !== out.room.head?.dealAt && counted.head ? send(allSockets(counted), roomMessage(counted, counted.head)) : [];
  // A step that ended the game (a seat's result, an agreed resign, a stop) tells the end once (rooms/ends.ts).
  const told = tell(markSeatsAway(markHostAway(counted, now), now), endOfStep(before.head, counted.head, now));
  const next = told.room;
  const ops: StoreOp[] = out.effects.flatMap((effect) => (effect.type === "store" ? effect.ops : []));
  const rest: Effect[] = forAudience([...out.effects, ...recount, ...told.effects].filter((effect) => effect.type !== "store"), next);
  const wiped = ops.some((op) => op.op === "wipe");
  if (!wiped && next.head && next.head.phase !== "opening" && next.head !== before.head) ops.push({ op: "head", head: next.head });
  const row = rowOf(next);
  if (row && !wiped && !sameRow(rowOf(before), row)) rest.push({ type: "writeRow", row, reply: next.head?.phase === "opening" });
  const due = nextDeadline(next);
  let alarmAt = next.alarmAt;
  if (due === null && alarmAt !== null) {
    rest.push({ type: "alarm", at: null });
    alarmAt = null;
  } else if (due !== null && due !== alarmAt) {
    rest.push({ type: "alarm", at: due });
    alarmAt = due;
  }
  return { room: alarmAt === next.alarmAt ? next : { ...next, alarmAt }, effects: [...(ops.length > 0 ? [{ type: "store" as const, ops }] : []), ...rest] };
}

export function step(room: RoomState, input: RoomInput, now: number): Result {
  return finish(room, route(room, input, now), now);
}
