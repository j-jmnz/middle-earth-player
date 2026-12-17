// A seat's digests of the numbers it has reduced (docs/architecture.md, Room server, The pure room). The first digest of a seat carries the game's `world` hash; the two seats' hashes must agree, and the stamp
// is then whole. A digest that waits for the other seat is stored. While a repair is open or the table is stopped digests are stored and not compared; the repair's end settles them.
import type { ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import { stop } from "./repair.ts";
import { settle } from "./settle.ts";
import type { Digest, Effect, Result, RoomState, StoreOp } from "./types.ts";
import { allSockets, roomMessage, send } from "./view.ts";

type DigestMessage = Extract<ClientMessage, { type: "digest" }>;

export function onDigest({ room, head, socket, conn }: Ctx, message: DigestMessage): Result {
  const seat = conn.seat;
  if (seat === null) return refuse(room, socket, "spectator");
  if (head.phase === "lobby") return refuse(room, socket, "not_started");
  let state = room;
  const ops: StoreOp[] = [];
  for (const item of message.items) {
    const entry = state.log[item.n - 1];
    if (!entry || entry.check !== undefined || entry.void || state.pending[item.n]?.[seat] !== undefined) continue;
    const digest: Digest = "refused" in item ? { refused: true } : { online: item.online, table: item.table };
    state = { ...state, pending: { ...state.pending, [item.n]: { ...state.pending[item.n], [seat]: digest } } };
    ops.push({ op: "digest", n: item.n, seat, digest });
  }
  const effects: Effect[] = ops.length > 0 ? [{ type: "store", ops }] : [];
  const worlded = message.world !== undefined && state.head?.seats[seat]?.world === null ? withWorld(state, seat, message.world) : result(state);
  state = worlded.room;
  effects.push(...worlded.effects);
  if (!state.head?.repair && !state.head?.stopped) {
    const settled = settle(state);
    state = settled.room;
    effects.push(...settled.effects);
  }
  return result(state, effects);
}

/** Records a seat's `world` hash. When both seats have sent one: equal hashes make the stamp whole, and different ones stop the table (the two clients built different games). */
function withWorld(room: RoomState, seat: 0 | 1, world: string): Result {
  const head = room.head;
  if (!head) return result(room);
  const seats = head.seats.map((record, at) => (at === seat ? { ...record, world } : record));
  const other = seats[seat === 0 ? 1 : 0]?.world;
  const next = { ...room, head: { ...head, seats } };
  if (other === null || other === undefined) return result(next);
  if (other !== world) return stop(next, "world");
  const whole = { ...next, head: { ...next.head, stamp: { ...head.stamp, world } } };
  return result(whole, send(allSockets(whole), roomMessage(whole, whole.head)));
}
