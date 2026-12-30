// The waiting room: a seat's deck, its Ready mark (both ready start the count to the deal: count.ts), and the seats' ways out (docs/architecture.md, Room server, The pure room). A changed deck clears both Ready marks. The room reads a deck only for its `masterBurglar` key, to refuse the deal to an older app (audience.ts).
import { MAX_DECK_BYTES, type ClientMessage, type CloseReason } from "../src/campaign/online/protocol/index.ts";
import { bothReady, dealNow, withCount } from "./count.ts";
import { dropSocket } from "./join.ts";
import { destroy } from "./lifetime.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Effect, Result, RoomState } from "./types.ts";
import { allSockets, jsonBytes, liveSockets, presenceMessage, roomMessage, send, withHead } from "./view.ts";

type DeckMessage = Extract<ClientMessage, { type: "deck" }>;
type ReadyMessage = Extract<ClientMessage, { type: "ready" }>;

export function onDeck({ room, head, socket, conn, now }: Ctx, message: DeckMessage): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "lobby") return refuse(room, socket, "started");
  if (jsonBytes(message.deck) > MAX_DECK_BYTES) return refuse(room, socket, "too_big");
  const seat = conn.seat;
  // The whole deck's cards are shown only at a table with Open hands on: the room drops them from a face at any other table, so a client cannot show them.
  const sent = message.face ?? null;
  const face = sent && !head.options.openHands && sent.cards ? { heroes: sent.heroes, threat: sent.threat, shared: sent.shared } : sent;
  if (JSON.stringify(room.decks[seat]) === JSON.stringify(message.deck) && JSON.stringify(head.seats[seat]?.face ?? null) === JSON.stringify(face)) return result(room);
  const decks = seat === 0 ? ([message.deck, room.decks[1]] as const) : ([room.decks[0], message.deck] as const);
  const next = withCount({ ...room, decks, head: { ...head, seats: head.seats.map((record, at) => ({ ...record, ready: false, face: at === seat ? face : record.face })) } }, now);
  return result(next, [{ type: "store", ops: [{ op: "deck", seat, deck: message.deck }] }], send(allSockets(next), roomMessage(next, next.head ?? head)));
}

export function onReady({ room, head, socket, conn, now }: Ctx, message: ReadyMessage): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "lobby") return refuse(room, socket, "started");
  const seat = conn.seat;
  if (message.ready && room.decks[seat] === null) return refuse(room, socket, "no_deck");
  if (head.seats[seat]?.ready === message.ready) return result(room);
  const next = withCount({ ...room, head: { ...head, seats: head.seats.map((record, at) => (at === seat ? { ...record, ready: message.ready } : record)) } }, now);
  return result(next, send(allSockets(next), roomMessage(next, next.head ?? head)));
}

/** The host deals at once when both seats have a deck and are ready. A client built before the count sends it (its room view carries no count); a client that counts never needs to. */
export function onDeal({ room, head, socket, conn, now }: Ctx): Result {
  if (conn.seat !== 0) return refuse(room, socket, conn.seat === null ? "spectator" : "not_host");
  if (head.phase !== "lobby") return refuse(room, socket, "started");
  const [first, second] = room.decks;
  if (head.seats.length < 2 || first === null || second === null) return refuse(room, socket, "no_deck");
  if (!bothReady(room)) return refuse(room, socket, "not_both_ready");
  return dealNow(room, now);
}

// The guest's seat is free: its record and deck are gone, the host's Ready mark is cleared (the table is not whole), and every socket of the guest's account is closed with `reason`.
function freeGuestSeat({ room, head, now }: Ctx, reason: CloseReason): Result {
  const guest = head.seats[1];
  if (!guest) return result(room);
  let state: RoomState = withCount(withHead(room, { seats: head.seats.slice(0, 1).map((record) => ({ ...record, ready: false })) }), now);
  state = { ...state, decks: [state.decks[0], null] };
  const effects: Effect[] = [{ type: "store", ops: [{ op: "deck", seat: 1, deck: null }] }];
  for (const [other, connection] of liveSockets(room)) {
    if (connection.seat !== 1) continue;
    const dropped = dropSocket(state, other, reason);
    state = dropped.room;
    effects.push(...dropped.effects);
  }
  const placed = state.head;
  return result(state, effects, placed ? send(allSockets(state), roomMessage(state, placed)) : [], placed ? send(allSockets(state), presenceMessage(state, placed)) : []);
}

/** The guest leaves the waiting room. */
export function onLeave(ctx: Ctx): Result {
  const { room, socket, conn, head } = ctx;
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (conn.seat === 0) return refuse(room, socket, "not_allowed");
  if (head.phase !== "lobby") return refuse(room, socket, "started");
  return freeGuestSeat(ctx, "left");
}

/** The host removes the guest from the waiting room. */
export function onRemove(ctx: Ctx): Result {
  const { room, socket, conn, head } = ctx;
  if (conn.seat !== 0) return refuse(room, socket, conn.seat === null ? "spectator" : "not_host");
  if (head.phase !== "lobby") return refuse(room, socket, "started");
  if (head.seats.length < 2) return refuse(room, socket, "no_change");
  return freeGuestSeat(ctx, "removed");
}

/** The host closes the waiting room, or a dealt table on which no move was made (its deal may not open on a device): every socket closes and the room and its row are deleted. */
export function onCloseTable({ room, head, socket, conn, now }: Ctx): Result {
  if (conn.seat !== 0) return refuse(room, socket, conn.seat === null ? "spectator" : "not_host");
  if (head.phase !== "lobby" && !(head.phase === "playing" && room.log.length === 0)) return refuse(room, socket, "started");
  return destroy(room, "closed", now);
}
