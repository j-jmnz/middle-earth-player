// Resume and signals (docs/architecture.md, Room server, The pure room). A client names the last number it has and its `tableDigest` there. The room answers with the entries after it in pages of
// `PAGE_ENTRIES`, or with the number to go back to when the client holds what the room does not. A socket follows the log (receives each new entry) once it has resumed.
import { PAGE_ENTRIES, scrubSignal, type ClientMessage, type Entry, type ServerMessage } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, unchanged, type Ctx } from "./out.ts";
import { spend } from "./rates.ts";
import { promptFor } from "./repair.ts";
import type { Result } from "./types.ts";
import { allSockets, send, sendTo, withConnection } from "./view.ts";

type ResumeMessage = Extract<ClientMessage, { type: "resume" }>;
type SignalMessage = Extract<ClientMessage, { type: "signal" }>;

/** The number the client must go back to, or null when what it holds is what the room holds. */
function rewindTo(log: readonly Entry[], baseAt: number, message: ResumeMessage): number | null {
  const last = log.length;
  if (message.last > last) return last;
  const held = log[message.last - 1];
  if (message.last > 0 && message.digest !== null && held && held.void !== true && held.check !== undefined && held.check !== message.digest) return baseAt;
  return null;
}

export function onResume({ room, head, socket, conn }: Ctx, message: ResumeMessage): Result {
  if (head.phase === "lobby") return refuse(room, socket, "not_started");
  const baseAt = room.base?.n ?? 0;
  const back = rewindTo(room.log, baseAt, message);
  if (back !== null) return result(room, sendTo(socket, { type: "rewind", to: back }));
  const needsBase = room.base !== null && message.last < baseAt;
  const from = Math.max(message.last, baseAt) + 1;
  const pages: ServerMessage[] = [];
  const rest = room.log.slice(from - 1);
  for (let at = 0; at === 0 || at < rest.length; at += PAGE_ENTRIES) {
    const entries = rest.slice(at, at + PAGE_ENTRIES);
    const page: ServerMessage = { type: "entries", from: from + at, entries, last: at + PAGE_ENTRIES >= rest.length };
    pages.push(needsBase && at === 0 && room.base ? { ...page, base: room.base } : page);
  }
  const follows = withConnection(room, socket, { ...conn, synced: true });
  return result(follows, [{ type: "attach", socket, attachment: { ...conn, synced: true } }], ...pages.map((page) => sendTo(socket, page)), ...promptFor(room, head).map((prompt) => sendTo(socket, prompt)));
}

/** A live signal: not stored, not ordered, passed to every other live connection, spectators included (they send none). A card in a hand loses its instance unless Open hands is on (`scrubSignal`), and Point (at a card or at a place) has a rate of its own: a signal over either is dropped with no answer. */
export function onSignal({ room, head, socket, conn, now }: Ctx, message: SignalMessage): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing") return refuse(room, socket, "not_started");
  const point = message.data.k === "p" || message.data.k === "s" || message.data.k === "t" ? spend(room, socket, "point", now) : { room, ok: true };
  if (!point.ok) return unchanged(point.room);
  // A phrase on a card goes only to a client that reads phrases (an older client's strict schema would refuse it), and not to a seat that hides this seat's chat.
  const from = conn.seat;
  const to = message.data.k === "t" ? allSockets(room, socket).filter((id) => {
    const other = room.connections[id];
    return other?.stage === "live" && other.phrases === true && !(other.seat !== null && head.seats[other.seat]?.chat?.hides === true);
  }) : allSockets(room, socket);
  return result(point.room, send(to, { type: "signal", from, n: message.n, data: scrubSignal(message.data, head.options.openHands) }));
}
