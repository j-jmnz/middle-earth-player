// A socket's way in and out: connect, the first message, the account server's answer to its ticket, the answer to the first row write, a closed socket and a sign-out or ban (docs/architecture.md, Room server,
// The pure room). The seat is given from the seat list as it is when the answer arrives, whatever ran while the room waited for it.
import { MAX_PENDING_SOCKETS, MAX_SPECTATORS, type CloseReason, type Seat } from "../src/campaign/online/protocol/index.ts";
import { chatLogFor, chatStateOf, seatChatOf } from "./chat.ts";
import { forget } from "./rates.ts";
import { result, unchanged } from "./out.ts";
import type { Connection, Effect, Head, LiveConnection, Redeemed, Result, RoomState, SeatRecord } from "./types.ts";
import { allSockets, isLive, liveSockets, presenceMessage, roomMessage, send, sendTo, spectatorCount, viewOf, withConnection, withHead } from "./view.ts";

/** Closes a socket and forgets it, after telling it why. */
export function dropSocket(room: RoomState, socket: string, reason: CloseReason): Result {
  return result(forget(withConnection(room, socket, null), socket), sendTo(socket, { type: "refused", reason }), [{ type: "close", socket, reason }]);
}

/** Tells a socket which side must update (`update`), closes it and forgets it: a version, or a rule, the two sides do not share. */
export function refuseProtocol(room: RoomState, socket: string, update: "app" | "room"): Result {
  return result(forget(withConnection(room, socket, null), socket), sendTo(socket, { type: "refused", reason: "protocol", update }), [{ type: "close", socket, reason: "protocol" }]);
}

/** What a client asked for on its address (`counts=1`, `phrases=1`, `results=1`, `burglar=1`, `mirror=1`, `resources=1`; rooms/audience.ts): an old client asks for none. */
export interface Asks {
  counts: boolean;
  phrases: boolean;
  results: boolean;
  burglar: boolean;
  mirror: boolean;
  resources: boolean;
}

const NO_ASKS: Asks = { counts: false, phrases: false, results: false, burglar: false, mirror: false, resources: false };

/** The words a connection keeps from what its client asked, each only when true, so an attachment holds no false flag. */
const asksOf = (asks: Partial<Asks>): Partial<Asks> => ({ ...(asks.counts ? { counts: true } : {}), ...(asks.phrases ? { phrases: true } : {}), ...(asks.results ? { results: true } : {}), ...(asks.burglar ? { burglar: true } : {}), ...(asks.mirror ? { mirror: true } : {}), ...(asks.resources ? { resources: true } : {}) });

export function connect(room: RoomState, socket: string, ticket: string, code: string, seed: number | null, now: number, asks: Asks = NO_ASKS): Result {
  const waiting = Object.values(room.connections).filter((other) => other.stage !== "live").length;
  if (waiting >= MAX_PENDING_SOCKETS) return dropSocket(room, socket, "timeout");
  const connection: Connection = { stage: "new", ticket, code, seed, since: now, ...asksOf(asks) };
  return result(withConnection(room, socket, connection), [{ type: "attach", socket, attachment: connection }]);
}

/** The first message was read and the protocol is right: the ticket goes to the account server. */
export function askTicket(room: RoomState, socket: string, connection: Extract<Connection, { stage: "new" }>, open: Extract<Connection, { stage: "asked" }>["open"]): Result {
  const asked: Connection = { stage: "asked", code: connection.code, seed: connection.seed, open, since: connection.since, ...asksOf(connection) };
  return result(withConnection(room, socket, asked), [{ type: "attach", socket, attachment: asked }, { type: "redeem", socket, ticket: connection.ticket }]);
}

const refuseTicket = (room: RoomState, socket: string): Result => dropSocket(room, socket, "ticket");

/** The account server answered a ticket: the socket gets a seat or a place among the spectators, or it is refused. */
export function onTicket(room: RoomState, socket: string, answer: Redeemed, now: number): Result {
  const asked = room.connections[socket];
  if (asked?.stage !== "asked") return unchanged(room);
  if (!answer.ok) return refuseTicket(room, socket);
  if (answer.purpose === "open") return openRoom(room, socket, asked, answer, now);
  if (asked.open !== null) return dropSocket(room, socket, "bad_message");
  const head = room.head;
  if (!head || head.phase === "opening") {
    const dropped = dropSocket(room, socket, "no_room");
    return result(dropped.room, dropped.effects, head ? [] : [{ type: "wrongCode", publicId: answer.publicId }]);
  }
  if (answer.room !== head.code) return refuseTicket(room, socket);
  // A house rule table deals a number of starting resources that an older app does not read: it never takes a place there, and it reaches the update-needed flow (docs/architecture.md, Room server, House rule number).
  if (head.startingResources !== undefined && asked.resources !== true) {
    return refuseProtocol(room, socket, "app");
  }
  return place(room, head, socket, answer, answer.purpose === "watch", now, { counts: asked.counts === true, phrases: asked.phrases === true, results: asked.results === true, burglar: asked.burglar === true, mirror: asked.mirror === true, resources: asked.resources === true });
}

function openRoom(room: RoomState, socket: string, asked: Extract<Connection, { stage: "asked" }>, answer: Extract<Redeemed, { ok: true }>, now: number): Result {
  const spec = asked.open;
  if (!spec || asked.seed === null) return dropSocket(room, socket, "bad_message");
  if (room.head) return refuseTicket(room, socket);
  // The number is a new field behind `resources=1`: a client that sends it without the word is not one that reads it back.
  if (spec.startingResources !== undefined && asked.resources !== true) return dropSocket(room, socket, "bad_message");
  const host: SeatRecord = { publicId: answer.publicId, displayName: answer.displayName, ready: false, face: null, world: null, report: null, chat: seatChatOf(answer.chat, null, now), ...(asked.phrases ? { phrases: true } : {}), ...(asked.burglar ? { burglar: true } : {}), ...(asked.mirror ? { mirror: true } : {}) };
  const head: Head = {
    code: asked.code,
    seed: asked.seed,
    scenarioId: spec.scenarioId,
    difficulty: spec.difficulty,
    ...(spec.startingResources !== undefined ? { startingResources: spec.startingResources } : {}),
    isPublic: spec.isPublic,
    announce: spec.isPublic && spec.announce,
    options: spec.options,
    phase: "opening",
    seats: [host],
    stamp: { engine: spec.engineVersion, world: null },
    proposal: null,
    repair: null,
    copyUsed: false,
    stopped: null,
    lastMove: now,
    hostAwaySince: null,
  };
  const live: Connection = { stage: "live", publicId: answer.publicId, seat: 0, synced: false, ...asksOf(asked) };
  return result({ ...withConnection(room, socket, live), head }, [{ type: "attach", socket, attachment: live }]);
}

/** The account server answered the first row write. */
export function onRowAnswer(room: RoomState, code: string, ok: boolean, reason: string | null, now: number): Result {
  const head = room.head;
  if (!head || head.phase !== "opening" || head.code !== code) return result(room, ok ? [{ type: "deleteRow", code }] : []);
  const host = liveSockets(room).find(([, connection]) => connection.seat === 0);
  if (!ok) {
    const without = { ...room, head: null };
    return host ? dropSocket(without, host[0], reason === "too_many_rooms" ? "room_limit" : "closed") : unchanged(without);
  }
  const opened = withHead(room, { phase: "lobby" });
  return result(opened, [{ type: "count", metric: "opened" }], host ? joinedFor(opened, host[0], host[1], now) : []);
}

function joinedFor(room: RoomState, socket: string, connection: LiveConnection, now: number): Effect[] {
  const head = room.head;
  if (!head) return [];
  const dealt = head.phase === "playing" || head.phase === "over";
  const you = connection.seat === null ? { role: "spectator" as const, publicId: connection.publicId } : { role: "seat" as const, seat: connection.seat, publicId: connection.publicId, chat: chatStateOf(head.seats[connection.seat]?.chat, now) };
  return sendTo(socket, { type: "joined", you, room: viewOf(room, head), deal: dealt && room.decks[0] !== null && room.decks[1] !== null ? { decks: [room.decks[0], room.decks[1]], seed: head.seed } : null });
}

/** Gives a joining account its place by the seat list as it is now. A second connection of one account takes over the first. */
function place(room: RoomState, head: Head, socket: string, answer: Extract<Redeemed, { ok: true }>, watchOnly: boolean, now: number, asks: Asks): Result {
  const { phrases, burglar, mirror } = asks;
  const known = head.seats.findIndex((record) => record.publicId === answer.publicId);
  // A player who gave the seat away does not sit down again: the seat is the other player's to take.
  if (known >= 0 && head.given === known) return dropSocket(room, socket, "gave");
  const earlier = liveSockets(room).filter(([other, connection]) => other !== socket && connection.publicId === answer.publicId);
  let state = room;
  const effects: Effect[] = [];
  for (const [other] of earlier) {
    const closed = dropSocket(state, other, "taken_over");
    state = closed.room;
    effects.push(...closed.effects);
  }
  let seat: Seat | null = null;
  let seats = head.seats;
  if (known >= 0) {
    seat = known as Seat;
    // A seat that comes back takes its chat as the account server says it now: the rules, the ban, the players it blocked.
    const chat = seatChatOf(answer.chat, seats[1 - known]?.publicId ?? null, now);
    seats = seats.map((record, at) => (at === known ? { ...record, displayName: answer.displayName, chat, phrases, burglar, mirror } : record));
  } else if (!watchOnly && head.phase === "lobby" && head.seats.length < 2 && !head.unwatched?.includes(answer.publicId)) {
    seat = 1;
    seats = [...seats, { publicId: answer.publicId, displayName: answer.displayName, ready: false, face: null, world: null, report: null, chat: seatChatOf(answer.chat, head.seats[0]?.publicId ?? null, now), ...(phrases ? { phrases: true } : {}), ...(burglar ? { burglar: true } : {}), ...(mirror ? { mirror: true } : {}) }];
  } else if (head.unwatched?.includes(answer.publicId)) {
    // A spectator a seat removed does not come back.
    const refused = dropSocket(state, socket, "unwatched");
    return { room: refused.room, effects: [...effects, ...refused.effects] };
  } else if (!head.options.spectators || spectatorCount(state) >= MAX_SPECTATORS) {
    const refused = dropSocket(state, socket, "full");
    return { room: refused.room, effects: [...effects, ...refused.effects] };
  }
  const live: Connection = { stage: "live", publicId: answer.publicId, seat, synced: false, ...asksOf(asks), ...(seat === null ? { name: answer.displayName } : {}) };
  const awayCleared = seat === 0 && head.hostAwaySince !== null ? { hostAwaySince: null } : {};
  state = { ...withConnection(state, socket, live), head: { ...head, seats, ...awayCleared } };
  const placed = state.head;
  if (!placed) return result(state, effects);
  // A seat that sat down and a spectator who came change the picture the seats read (the seat list, the list of spectators); a seat that came back changes only who is connected.
  // A seat that came back with another reading of phrases than the seat list holds changes the picture too (`RoomView.talk`, `RoomView.burglar`, `RoomView.mirror`).
  const structural = known < 0 || (head.seats[known]?.phrases === true) !== phrases || (head.seats[known]?.burglar === true) !== burglar || (head.seats[known]?.mirror === true) !== mirror;
  return result(
    state,
    effects,
    [{ type: "attach", socket, attachment: live }],
    joinedFor(state, socket, live, now),
    seat === null ? [] : chatLogFor(state, placed, seat, socket),
    send(allSockets(state, socket), structural ? roomMessage(state, placed) : presenceMessage(state, placed)),
  );
}

/** A socket closed. */
export function onClosed(room: RoomState, socket: string): Result {
  const connection = room.connections[socket];
  if (!connection) return unchanged(room);
  const state = forget(withConnection(room, socket, null), socket);
  const head = state.head;
  if (!head || !isLive(connection)) return unchanged(state);
  if (head.phase === "opening" && connection.seat === 0) return unchanged({ ...state, head: null });
  return result(state, send(allSockets(state), connection.seat === null ? roomMessage(state, head) : presenceMessage(state, head)));
}

/** An account signed out or is banned: its sockets close. */
export function onAccount(room: RoomState, publicId: string, reason: "signed_out" | "banned"): Result {
  let state = room;
  const effects: Effect[] = [];
  for (const [socket, connection] of Object.entries(room.connections)) {
    if (!isLive(connection) || connection.publicId !== publicId) continue;
    const closed = dropSocket(state, socket, reason);
    state = closed.room;
    effects.push(...closed.effects);
  }
  const head = state.head;
  const watched = Object.values(room.connections).some((connection) => isLive(connection) && connection.publicId === publicId && connection.seat === null);
  return result(state, effects, head && effects.length > 0 ? send(allSockets(state), watched ? roomMessage(state, head) : presenceMessage(state, head)) : []);
}
