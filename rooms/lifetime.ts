// How long a room lives (docs/architecture.md, Room server, The pure room): a waiting room closes 30 minutes after its host's last connection ended, and any room is deleted 30 days after its last move,
// with its row on the account server. One alarm serves both: it is set for the nearest deadline and, when it rings early, set again.
import { PENDING_SOCKET_MS, ROOM_LIFETIME_MS, WAITING_ROOM_MS, type CloseReason } from "../src/campaign/online/protocol/index.ts";
import { bothReady, dealNow, withCount } from "./count.ts";
import { endOfClose } from "./ends.ts";
import { dropSocket } from "./join.ts";
import { result } from "./out.ts";
import { EMPTY_ROOM, type Effect, type Result, type RoomState } from "./types.ts";
import { seatConnected } from "./view.ts";

/** When a socket that has not finished its hello and ticket is closed, or null when no socket waits. */
function pendingDeadline(room: RoomState): number | null {
  const since = Object.values(room.connections).flatMap((connection) => (connection.stage === "live" ? [] : [connection.since]));
  return since.length === 0 ? null : Math.min(...since) + PENDING_SOCKET_MS;
}

/** The one host-gone rule: a waiting room whose host has no live connection starts its 30 minutes, whichever path dropped the socket (closed, too big, not JSON, signed out, banned, taken over). */
export function markHostAway(room: RoomState, now: number): RoomState {
  const head = room.head;
  if (!head || head.phase !== "lobby" || head.hostAwaySince !== null || seatConnected(room, 0)) return room;
  return { ...room, head: { ...head, hostAwaySince: now } };
}

/** The seats of a game in play note when their last connection ended, and forget it when one comes back (rooms/seats.ts, `onTakeSeat` reads it). */
export function markSeatsAway(room: RoomState, now: number): RoomState {
  const head = room.head;
  if (!head || head.phase !== "playing") return room;
  let changed = false;
  const seats = head.seats.map((record, at) => {
    const here = seatConnected(room, at as 0 | 1);
    const since = record.awaySince ?? null;
    if (here ? since === null : since !== null) return record;
    changed = true;
    return { ...record, awaySince: here ? null : now };
  });
  return changed ? { ...room, head: { ...head, seats } } : room;
}

/** The time of the nearest deadline, or null when the room has none. */
export function nextDeadline(room: RoomState): number | null {
  const head = room.head;
  const pending = pendingDeadline(room);
  if (!head || head.phase === "opening") return pending;
  const expiry = head.lastMove + ROOM_LIFETIME_MS;
  const closing = head.phase === "lobby" && head.hostAwaySince !== null ? Math.min(expiry, head.hostAwaySince + WAITING_ROOM_MS) : expiry;
  // The count to the deal (rooms/count.ts) is a deadline of the waiting room too.
  const roomDeadline = head.phase === "lobby" && head.dealAt != null ? Math.min(closing, head.dealAt) : closing;
  return pending === null ? roomDeadline : Math.min(roomDeadline, pending);
}

/** Closes the sockets that waited too long for their first message or their ticket's answer. */
function dropStale(room: RoomState, now: number): Result {
  let state = room;
  const effects: Effect[] = [];
  for (const [socket, connection] of Object.entries(room.connections)) {
    if (connection.stage === "live" || now < connection.since + PENDING_SOCKET_MS) continue;
    const closed = dropSocket(state, socket, "timeout");
    state = closed.room;
    effects.push(...closed.effects);
  }
  return result(state, effects);
}

/** Closes every socket, forgets everything the room stored and deletes its row. A game in play whose end was not told tells it now (`endOfClose`): `now` is the time of the close. */
export function destroy(room: RoomState, reason: CloseReason, now: number): Result {
  const code = room.head?.code;
  const end = endOfClose(room.head, reason, now);
  let state = room;
  const effects: Effect[] = [];
  for (const socket of Object.keys(room.connections)) {
    const closed = dropSocket(state, socket, reason);
    state = closed.room;
    effects.push(...closed.effects);
  }
  return result({ ...EMPTY_ROOM, connections: state.connections }, effects, [{ type: "store", ops: [{ op: "wipe" }] }], code ? [{ type: "deleteRow", code }] : [], end ? [{ type: "end", end }] : []);
}

export function onAlarm(room: RoomState, now: number): Result {
  const head = room.head;
  const stale = dropStale({ ...room, alarmAt: null }, now);
  if (!head || head.phase === "opening") return stale;
  if (head.phase === "lobby" && head.hostAwaySince !== null && !seatConnected(room, 0) && now >= head.hostAwaySince + WAITING_ROOM_MS) return destroy(stale.room, "closed", now);
  if (now >= head.lastMove + ROOM_LIFETIME_MS) return destroy(stale.room, "expired", now);
  // The count ran out with both seats still ready and connected: deal. A stamp left with a seat not ready or not connected is cleared, so the alarm does not ring for it again.
  if (head.phase === "lobby" && head.dealAt != null && now >= head.dealAt) {
    if (!bothReady(stale.room)) return { room: withCount(stale.room, now), effects: stale.effects };
    const dealt = dealNow(stale.room, now);
    return { room: dealt.room, effects: [...stale.effects, ...dealt.effects] };
  }
  return stale;
}
