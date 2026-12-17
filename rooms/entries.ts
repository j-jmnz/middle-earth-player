// Moves into the log: an intent, a run of automatic answers and an Undo (docs/architecture.md, Room server, The pure room). The room accepts a message only on the log's last number, stamps it with the
// sender's seat and the next number, stores it and sends it to everyone who follows the log. It never reads an intent. An id the log holds is answered with its entry and stored once.
import { MAX_INTENT_BYTES, MAX_LOG_ENTRIES, type ClientMessage, type Entry, type Refusal } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, touched, type Ctx } from "./out.ts";
import type { Head, Result, RoomState } from "./types.ts";
import { jsonBytes, send, sendTo, socketsWhere } from "./view.ts";

type Intent = Extract<ClientMessage, { type: "intent" }>;
type Answers = Extract<ClientMessage, { type: "answers" }>;
type Undo = Extract<ClientMessage, { type: "undo" }>;

/** The entry with this id. A retry names a recent entry, so the search runs from the end. */
export function entryById(log: readonly Entry[], id: string): Entry | undefined {
  for (let at = log.length - 1; at >= 0; at -= 1) if (log[at]?.id === id) return log[at];
  return undefined;
}

/** Why no entry can be added now, or null. */
export function gateReason(head: Head): Refusal | null {
  if (head.phase === "lobby") return "not_started";
  if (head.phase === "over") return "over";
  if (head.stopped !== null) return "stopped";
  if (head.given !== undefined) return "given";
  if (head.repair !== null) return "repair";
  return null;
}

/** Adds entries (already numbered) to the log: stored first, then sent to every connection that follows the log and to the sender, who needs its own entry whether or not it resumed. */
export function append(room: RoomState, head: Head, entries: Entry[], sender: string, now: number): Result {
  const next = { ...room, log: [...room.log, ...entries], head: touched(head, now) };
  const to = [...new Set([sender, ...socketsWhere(room, (connection) => connection.synced)])];
  return result(next, [{ type: "store", ops: entries.map((entry) => ({ op: "append" as const, entry })) }], ...entries.map((entry) => send(to, { type: "entry", entry })));
}

/**
 * The checks every entry message passes, in order: the sender holds a seat, an id the log holds is answered, the room takes entries now, the message was made on the last number, the log has room.
 * Returns the refusal, or the answer to a resend, or null when the message may be added.
 */
export function admit(ctx: Ctx, id: string, base: number, roomFor = 1, counted = false): Result | null {
  const { room, head, socket, conn } = ctx;
  if (conn.seat === null) return refuse(room, socket, "spectator", { id, counted });
  const known = entryById(room.log, id);
  if (known) return known.seat === conn.seat ? result(room, sendTo(socket, { type: "entry", entry: known })) : refuse(room, socket, "stale", { id, counted });
  const gate = gateReason(head);
  if (gate) return refuse(room, socket, gate, { id, counted });
  if (base !== room.log.length) return refuse(room, socket, "stale", { id, counted });
  if (room.log.length + roomFor > MAX_LOG_ENTRIES) return refuse(room, socket, "log_full", { id, counted });
  return null;
}

export function onIntent(ctx: Ctx, message: Intent): Result {
  const { room, head, socket, conn, now } = ctx;
  const early = admit(ctx, message.id, message.base, 1, true);
  if (early) return early;
  if (jsonBytes(message.intent) > MAX_INTENT_BYTES) return refuse(room, socket, "too_big", { id: message.id, counted: true });
  const entry: Entry = { kind: "intent", n: room.log.length + 1, seat: conn.seat ?? 0, id: message.id, intent: message.intent };
  return append(room, head, [entry], socket, now);
}

/** A run of one seat's automatic answers: each takes the next number. A run the log holds in full is answered again and stored once. */
export function onAnswers(ctx: Ctx, message: Answers): Result {
  const { room, head, socket, conn, now } = ctx;
  const ids = message.items.map((item) => item.id);
  // Every refusal carries the first id: it is the one the session's pending batch holds, so the batch clears at once.
  const named = { id: ids[0] ?? "", counted: true };
  if (new Set(ids).size !== ids.length) return refuse(room, socket, "bad_message", named);
  const known = ids.map((id) => entryById(room.log, id));
  const held = known.filter((entry): entry is Entry => entry !== undefined);
  if (held.length > 0) {
    if (conn.seat !== null && held.length === ids.length && held.every((entry) => entry.seat === conn.seat)) return result(room, ...held.map((entry) => sendTo(socket, { type: "entry", entry })));
    return refuse(room, socket, conn.seat === null ? "spectator" : "stale", named);
  }
  const early = admit(ctx, ids[0] ?? "", message.base, message.items.length, true);
  if (early) return early;
  if (message.items.some((item) => jsonBytes(item.intent) > MAX_INTENT_BYTES)) return refuse(room, socket, "too_big", named);
  const entries: Entry[] = message.items.map((item, at) => ({ kind: "intent", n: room.log.length + 1 + at, seat: conn.seat ?? 0, id: item.id, intent: item.intent }));
  return append(room, head, entries, socket, now);
}

/** Whether `seat` may take back entry `takes`: it is the seat's own intent, not taken back, with no later entry of the other seat and no later intent of its own that stands. */
export function undoable(log: readonly Entry[], seat: number, takes: number): boolean {
  const target = log[takes - 1];
  if (target?.kind !== "intent" || target.seat !== seat) return false;
  const taken = new Set(log.flatMap((entry) => (entry.kind === "undo" ? [entry.takes] : [])));
  if (taken.has(takes)) return false;
  return log.slice(takes).every((later) => later.seat === seat && !(later.kind === "intent" && !taken.has(later.n)));
}

export function onUndo(ctx: Ctx, message: Undo): Result {
  const { room, head, socket, conn, now } = ctx;
  const early = admit(ctx, message.id, message.base);
  if (early) return early;
  if (message.takes > room.log.length) return refuse(room, socket, "unknown_entry", { id: message.id });
  if (!undoable(room.log, conn.seat ?? 0, message.takes)) return refuse(room, socket, "not_allowed", { id: message.id });
  const entry: Entry = { kind: "undo", n: room.log.length + 1, seat: conn.seat ?? 0, id: message.id, takes: message.takes };
  return append(room, head, [entry], socket, now);
}
