// How a dealt game ended, told once to the stats server (docs/architecture.md, Room server, Game ends). The room reads no intent, so it names the ends it sees itself (the players agreed to resign, the table
// stopped, a given seat was taken or the game ended, the room was deleted after its last move) and takes won or lost from the first seat that says so (`result`, sent by an app that asked with `results=1`).
// The first end is the one told: a game a seat called won and the players later resigned stays won. A waiting room that never dealt tells nothing. Pure.
import type { CloseReason, GameResult } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { EndKind, Head, OnlineEnd, Result, RoomState } from "./types.ts";
import { withHead } from "./view.ts";

const MINUTE = 60_000;
/** The play time is rounded to this many minutes, as a game row's is (stats/limits.ts, `MINUTES_STEP`), and held under the stats server's bound (`MAX_ONLINE_MINUTES`). scripts/rooms/contract.test.ts holds both equal. */
export const MINUTES_STEP = 5;
export const MAX_MINUTES = 60 * 24 * 60;

/** The UTC date of a time, as the stats server keeps a day. */
const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** Whether the game was dealt and its end is not told yet. */
const open = (head: Head | null): head is Head => head !== null && (head.phase === "playing" || head.phase === "over") && head.told !== true;

/** The record of an end at `at`. An abandoned game has no play time: its room waited 30 days for a move. */
export function endRecord(head: Head, end: EndKind, at: number, said?: GameResult): OnlineEnd {
  const minutes = end === "abandoned" || head.dealtAt === undefined ? null : Math.min(MAX_MINUTES, Math.round(Math.max(0, at - head.dealtAt) / MINUTE / MINUTES_STEP) * MINUTES_STEP);
  return { day: dayOf(at), scenarioId: head.scenarioId, difficulty: head.difficulty, isPublic: head.isPublic, end, cause: said?.cause ?? null, rounds: said?.rounds ?? null, minutes };
}

/** The end a step made, from the head before and after it: a seat's result, an agreed resign or a stop. Null when the step ended nothing, or the end was told before. */
export function endOfStep(before: Head | null, after: Head | null, now: number): OnlineEnd | null {
  if (!open(before) || !open(after)) return null;
  if (after.result && !before.result) return endRecord(after, after.result.result, now, after.result);
  if (before.phase === "playing" && after.phase === "over") return endRecord(after, "resigned", now);
  if (before.stopped === null && after.stopped !== null) return endRecord(after, "stopped", now);
  return null;
}

/** The end of a room that closes for good with a game in play (rooms/lifetime.ts, `destroy`), or null. A room closes with `closed` after both seats went on alone, which follows a stop that was told, or when the host closes a dealt table with no move, which is no game played: neither is told. */
export function endOfClose(head: Head | null, reason: CloseReason, now: number): OnlineEnd | null {
  if (!open(head)) return null;
  if (reason === "taken" || reason === "ended") return endRecord(head, reason, now);
  return reason === "expired" ? endRecord(head, "abandoned", head.lastMove) : null;
}

/** A seat says how the game ended on its device. The first seat's word is kept; the other seat's, a spectator's and one before the deal are refused. */
export function onResult({ room, head, socket, conn }: Ctx, said: GameResult): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing" && head.phase !== "over") return refuse(room, socket, "not_started");
  if (head.result || head.told === true) return refuse(room, socket, "no_change");
  // A won game has no loss's word, whatever a client sent, so the stats server does not refuse the record.
  return result(withHead(room, { result: { result: said.result, cause: said.result === "lost" ? said.cause : null, rounds: said.rounds } }));
}

/** The head with its end told and the seat's word dropped (the record carries it), and the effect that tells it. */
export function tell(room: RoomState, end: OnlineEnd | null): Result {
  if (end === null || !room.head) return result(room);
  const { result: _said, ...head } = room.head;
  return result({ ...room, head: { ...head, told: true } }, [{ type: "end", end }]);
}
