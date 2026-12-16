// The count before the deal (docs/architecture.md, Room server, The pure room): when both seats hold a deck and are ready the room stamps `head.dealAt`, `DEAL_COUNT_MS` ahead of its clock, and its alarm deals at that time.
// Anything that clears a Ready mark (a changed deck, Wait, not ready, a seat that leaves) clears the stamp too, so the stamp is set only while both seats are ready.
import { DEAL_COUNT_MS } from "../src/campaign/online/protocol/index.ts";
import { result } from "./out.ts";
import type { Result, RoomState } from "./types.ts";
import { allSockets, roomMessage, send } from "./view.ts";

/** Both seats hold a deck and are ready. */
export function bothReady(room: RoomState): boolean {
  const head = room.head;
  return !!head && head.phase === "lobby" && head.seats.length === 2 && head.seats.every((record) => record.ready) && room.decks[0] !== null && room.decks[1] !== null;
}

/** The room with its count set (a new one `DEAL_COUNT_MS` from `now`, a running one kept) while both seats are ready, and cleared otherwise. */
export function withCount(room: RoomState, now: number): RoomState {
  const head = room.head;
  if (!head) return room;
  const running = head.dealAt ?? null;
  const at = bothReady(room) ? (running ?? now + DEAL_COUNT_MS) : null;
  if (at === running) return room;
  const { dealAt: _gone, ...rest } = head;
  return { ...room, head: at === null ? rest : { ...rest, dealAt: at } };
}

/** The deal: the phase moves on, and every connection gets the decks and the seed. */
export function dealNow(room: RoomState, now: number): Result {
  const head = room.head;
  const [first, second] = room.decks;
  if (!head || first === null || second === null) return result(room);
  const { dealAt: _gone, ...rest } = head;
  const next = { ...room, head: { ...rest, phase: "playing" as const, lastMove: now, hostAwaySince: null } };
  return result(next, send(allSockets(next), roomMessage(next, next.head!)), send(allSockets(next), { type: "dealt", deal: { decks: [first, second], seed: head.seed } }));
}
