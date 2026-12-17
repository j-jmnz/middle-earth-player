// What the session sends about a seat of a game in play (docs/architecture.md, Online session, Seats in play; the room's half is `rooms/seats.ts`): give the seat, take the other player's, end the game, or go on
// alone from a stopped table. Each goes only while the socket is joined to a dealt game. The room checks who may send it and answers a refusal. Pure.
import { ABSENT_SEAT_MS, type RoomView, type Seat } from "../protocol/index.ts";

import type { Draft, Input, Session } from "./types.ts";

type SeatInput = Extract<Input, { type: "giveSeat" | "takeSeat" | "endTable" | "continueAlone" }>["type"];

/** Whether a seat message goes out now: the socket is joined to a dealt game and this client's place has not ended. */
export const canSendSeat = (s: Session): boolean => s.up && s.joined && s.seat !== null && s.deal !== null && s.ended === null;

export function onSeat(s: Session, type: SeatInput): Draft {
  if (!canSendSeat(s)) return { session: s, effects: [], moves: [] };
  return { session: s, effects: [{ type: "send", message: { type } }], moves: [] };
}

/** What a player who stays at a table may do about the seat of the other: take it because it was given, or because its player was away a week. `days` is the whole days of the absence. */
export type SeatOffer = { kind: "given" } | { kind: "absent"; days: number };

/** The seat offer of a room for the seat `mine` at `now` (ms), or null: nothing to offer while the game is not in play, is stopped, or the other player is here or was away less than a week. */
export function seatOffer(room: RoomView | null, mine: Seat | null, now: number): SeatOffer | null {
  if (!room || mine === null || room.phase !== "playing" || room.stopped !== null) return null;
  if (room.given !== undefined) return room.given !== mine ? { kind: "given" } : null;
  const other = room.seats.find((seat) => seat.seat !== mine);
  const since = other?.awaySince ?? null;
  if (!other || other.connected || since === null || now - since < ABSENT_SEAT_MS) return null;
  return { kind: "absent", days: Math.floor((now - since) / (24 * 60 * 60 * 1000)) };
}

/** Whether this device holds the game whole (it replayed the log to a table and keeps the local record of it), so it can write it as a standalone game: what Continue two-handed and Continue alone need. */
export const canHandOver = (s: Session): boolean => s.seat !== null && s.deal !== null && s.active !== null && s.confirmed !== null;
