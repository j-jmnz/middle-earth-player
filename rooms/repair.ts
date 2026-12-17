// The repair of a difference and the stamp (docs/architecture.md, Room server, The pure room). First each client replays the room's log and sends its digest again. If the two now agree the game goes on.
// If not, the host's state copy becomes the game's new start, once in a game; the guest checks it. A second difference, or a state that fails the check, stops the table for both. A client on a newer
// stamp that replayed the log says so; when both seats do on one stamp the room raises its stamp.
import type { ClientMessage, ServerMessage, StopReason } from "../src/campaign/online/protocol/index.ts";
import { MAX_STATE_COPY_BYTES } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import { sameDigest, settle, settleNumber, startRepair } from "./settle.ts";
import type { Digest, Head, Result, RoomState } from "./types.ts";
import { allSockets, jsonBytes, roomMessage, send } from "./view.ts";

type RepairDigest = Extract<ClientMessage, { type: "repairDigest" }>;
type StateCopy = Extract<ClientMessage, { type: "stateCopy" }>;
type StateCheck = Extract<ClientMessage, { type: "stateCheck" }>;
type StampReport = Extract<ClientMessage, { type: "stampReport" }>;

const asDigest = (item: RepairDigest["item"]): Digest => ("refused" in item ? { refused: true } : { online: item.online, table: item.table });

/** Stops the table for both: no entry is accepted from now on. */
export function stop(room: RoomState, reason: StopReason): Result {
  const head = room.head;
  if (!head) return result(room);
  const state = { ...room, head: { ...head, stopped: reason, repair: null } };
  return result(state, send(allSockets(state), { type: "stopped", reason }), send(allSockets(state), roomMessage(state, state.head ?? head)));
}

/** What a client that resumes during a repair or on a stopped table is told again. */
export function promptFor(room: RoomState, head: Head): ServerMessage[] {
  if (head.stopped) return [{ type: "stopped", reason: head.stopped }];
  const repair = head.repair;
  if (!repair) return [];
  if (repair.stage === "check" && room.base) return [{ type: "rebase", base: room.base }];
  return [{ type: "repair", n: repair.n, stage: repair.stage === "replay" ? "replay" : "state" }];
}

/** The repair is over: everyone is told, and the digests that waited are settled. */
function finish(room: RoomState, how: "replay" | "state", n: number): Result {
  const head = room.head;
  if (!head) return result(room);
  const state = { ...room, head: { ...head, repair: null } };
  const done = result(state, send(allSockets(state), { type: "repair", n, stage: "done", how }), send(allSockets(state), roomMessage(state, state.head ?? head)), [{ type: "count", metric: "repair" }]);
  const next = settle(done.room);
  return { room: next.room, effects: [...done.effects, ...next.effects] };
}

export function onRepairDigest({ room, head, socket, conn }: Ctx, message: RepairDigest): Result {
  const repair = head.repair;
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (!repair || repair.stage !== "replay" || message.item.n !== repair.n) return refuse(room, socket, "not_in_repair");
  const digests = { ...repair.digests, [conn.seat]: asDigest(message.item) };
  const [a, b] = [digests[0], digests[1]];
  const waiting = { ...room, head: { ...head, repair: { ...repair, digests } } };
  if (!a || !b) return result(waiting);
  if (!sameDigest(a, b)) return head.copyUsed ? stop(waiting, "difference") : startRepair(waiting, repair.n, "state");
  const settled = settleNumber({ ...waiting, head: { ...head, repair: null } }, repair.n, "refused" in a ? null : a.table);
  const done = finish(settled.room, "replay", repair.n);
  return { room: done.room, effects: [...settled.effects, ...done.effects] };
}

/** The host's state after number `n` is the game's new start. */
export function onStateCopy({ room, head, socket, conn }: Ctx, message: StateCopy): Result {
  const repair = head.repair;
  if (conn.seat !== 0) return refuse(room, socket, conn.seat === null ? "spectator" : "not_host");
  if (!repair || repair.stage !== "state") return refuse(room, socket, "not_in_repair");
  if (message.n < repair.n || message.n > room.log.length || jsonBytes(message.state) > MAX_STATE_COPY_BYTES) return refuse(room, socket, jsonBytes(message.state) > MAX_STATE_COPY_BYTES ? "too_big" : "bad_state");
  const base = { n: message.n, state: message.state };
  const pending = Object.fromEntries(Object.entries(room.pending).filter(([key]) => Number(key) > message.n));
  const state = { ...room, base, pending, head: { ...head, copyUsed: true, repair: { ...repair, stage: "check" as const, digests: {} } } };
  return result(state, [{ type: "store", ops: [{ op: "base", base }, { op: "dropDigests", through: message.n }] }], send(allSockets(state, socket), { type: "rebase", base }));
}

/** The guest says whether the state copy passed `checkState`. */
export function onStateCheck({ room, head, socket, conn }: Ctx, message: StateCheck): Result {
  const repair = head.repair;
  if (conn.seat !== 1) return refuse(room, socket, conn.seat === null ? "spectator" : "not_allowed");
  if (!repair || repair.stage !== "check" || !room.base || room.base.n !== message.n) return refuse(room, socket, "not_in_repair");
  return message.ok ? finish(room, "state", repair.n) : stop(room, "check");
}

/** A seat replayed the log on a newer stamp. */
export function onStampReport({ room, head, socket, conn }: Ctx, message: StampReport): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing" || message.stamp.world === null || message.stamp.engine <= head.stamp.engine) return refuse(room, socket, "no_change");
  if (!message.clean) return unclean(room, head, socket);
  const seats = head.seats.map((record, at) => (at === conn.seat ? { ...record, report: message.stamp } : record));
  const other = seats[conn.seat === 0 ? 1 : 0]?.report;
  const same = other !== null && other !== undefined && other.engine === message.stamp.engine && other.world === message.stamp.world;
  if (!same) return result({ ...room, head: { ...head, seats } });
  const raised = { ...room, head: { ...head, seats: seats.map((record) => ({ ...record, report: null })), stamp: message.stamp } };
  return result(raised, send(allSockets(raised), { type: "stamp", stamp: message.stamp }), send(allSockets(raised), roomMessage(raised, raised.head ?? head)));
}

/** A replay on the newer stamp did not match: the table halts for both and the host's state at the last number both agreed on becomes the new start (once in a game). */
function unclean(room: RoomState, head: Head, socket: string): Result {
  if (head.repair || head.stopped) return result(room);
  const agreed = [...room.log].reverse().find((entry) => entry.check !== undefined)?.n;
  if (agreed === undefined) return refuse(room, socket, "no_change");
  if (head.copyUsed) return stop(room, "check");
  return startRepair(room, agreed, "state");
}
