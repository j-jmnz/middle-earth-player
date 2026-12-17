// Rate windows and sizes by kind of message (docs/architecture.md, Room server, Limits). The windows are in the room state, by socket, so the function stays pure.
import { ENVELOPE_BYTES, MAX_BATCH_BYTES, MAX_DECK_BYTES, MAX_INTENT_BYTES, MAX_REPORT_BYTES, MAX_SIGNAL_BYTES, MAX_SMALL_BYTES, MAX_STATE_COPY_BYTES, RATES, type ClientMessageType, type RateKind } from "../src/campaign/online/protocol/index.ts";
import type { RoomState } from "./types.ts";

/** The rate window a kind of message counts in. */
export function rateKindOf(type: ClientMessageType): RateKind {
  if (type === "intent" || type === "answers") return "intent";
  if (type === "digest" || type === "repairDigest") return "digest";
  if (type === "signal") return "signal";
  if (type === "chat" || type === "phrase") return "chat";
  if (type === "chatReport") return "chatReport";
  return "control";
}

/** The most bytes the whole message of a kind may hold. An intent and a deck are also measured on their own (entries.ts, lobby.ts). */
export function messageLimit(type: ClientMessageType): number {
  switch (type) {
    case "intent":
      return MAX_INTENT_BYTES + ENVELOPE_BYTES;
    case "answers":
      return MAX_BATCH_BYTES;
    case "deck":
      return MAX_DECK_BYTES + ENVELOPE_BYTES;
    case "signal":
      return MAX_SIGNAL_BYTES;
    case "report":
      return MAX_REPORT_BYTES + ENVELOPE_BYTES;
    case "stateCopy":
      return MAX_STATE_COPY_BYTES + ENVELOPE_BYTES;
    default:
      return MAX_SMALL_BYTES;
  }
}

/** Counts one message of `kind` from `socket`. `ok` is false from the message that passes the limit until the window ends. */
export function spend(room: RoomState, socket: string, kind: RateKind, now: number): { room: RoomState; ok: boolean } {
  const rate = RATES[kind];
  const windows = room.rates[socket] ?? {};
  const seen = windows[kind];
  const next = !seen || now - seen.start >= rate.windowMs ? { start: now, count: 1 } : { start: seen.start, count: seen.count + 1 };
  return { room: { ...room, rates: { ...room.rates, [socket]: { ...windows, [kind]: next } } }, ok: next.count <= rate.max };
}

/** The state without a socket's windows. */
export function forget(room: RoomState, socket: string): RoomState {
  const { [socket]: _gone, ...rest } = room.rates;
  return { ...room, rates: rest };
}
