// Leaving a game in play (docs/architecture.md, Room server, Room seats in play; docs/plans/online-multiplayer.md, section 15): a seat gives itself to the other player, the other player takes a given seat, or one that no
// connection held for a week, and goes on alone with both seats on its own device, and a stopped table's seats go on alone. The room runs no rules: it keeps who holds what, takes no entry while a seat is given, and
// closes when the game leaves it. The game itself is written on the device that goes on (src/screens/online/hand-over.ts).
import { ABSENT_SEAT_MS } from "../src/campaign/online/protocol/index.ts";
import { dropSocket } from "./join.ts";
import { destroy } from "./lifetime.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Effect, Result } from "./types.ts";
import { allSockets, liveSockets, otherOf, roomMessage, send, seatConnected, withHead } from "./view.ts";


/** A seat of a game in play gives itself to the other player: its sockets close with `gave`, an open proposal is dropped (the giver cannot answer it), and the others get the room's picture with `given`. */
export function onGiveSeat({ room, head, socket, conn }: Ctx): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing") return refuse(room, socket, head.phase === "over" ? "over" : "not_started");
  if (head.stopped !== null) return refuse(room, socket, "stopped");
  if (head.given !== undefined) return refuse(room, socket, "given");
  let state = withHead(room, { given: conn.seat, proposal: null });
  const effects: Effect[] = [];
  for (const [other, connection] of liveSockets(room)) {
    if (connection.seat !== conn.seat) continue;
    const dropped = dropSocket(state, other, "gave");
    state = dropped.room;
    effects.push(...dropped.effects);
  }
  const placed = state.head;
  return result(state, effects, placed ? send(allSockets(state), roomMessage(state, placed)) : []);
}

/** The other player takes the seat. It is free to take when it was given, or when its seat had no connection for `ABSENT_SEAT_MS`. The room closes: every socket gets `taken`. */
export function onTakeSeat({ room, head, socket, conn, now }: Ctx): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing") return refuse(room, socket, head.phase === "over" ? "over" : "not_started");
  if (head.stopped !== null) return refuse(room, socket, "stopped");
  if (head.given === conn.seat) return refuse(room, socket, "not_allowed");
  const other = otherOf(conn.seat);
  const away = head.seats[other]?.awaySince ?? null;
  const absent = !seatConnected(room, other) && away !== null && now - away >= ABSENT_SEAT_MS;
  if (head.given !== other && !absent) return refuse(room, socket, "not_absent");
  return destroy(room, "taken", now);
}

/** The player who was given a seat ends the game instead of going on. */
export function onEndTable({ room, head, socket, conn, now }: Ctx): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.given === undefined || head.given === conn.seat) return refuse(room, socket, "not_allowed");
  return destroy(room, "ended", now);
}

/** A seat of a stopped table says it went on alone. Both seats saying it closes the room. */
export function onContinueAlone({ room, head, socket, conn, now }: Ctx): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.stopped === null) return refuse(room, socket, "not_stopped");
  const alone = head.alone ?? [];
  if (alone.includes(conn.seat)) return refuse(room, socket, "no_change");
  const next = [...alone, conn.seat];
  if (next.length === 2) return destroy(room, "closed", now);
  return result(withHead(room, { alone: next }));
}
