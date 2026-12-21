// What the room reads from its own state: who is connected, the picture of the room sent to clients, and the row the account server keeps (docs/architecture.md, Room server, The pure room).
import type { Json, RoomView, Seat, ServerMessage, Watcher } from "../src/campaign/online/protocol/index.ts";
import type { Connection, Effect, Head, LiveConnection, RoomRow, RoomState } from "./types.ts";

const encoder = new TextEncoder();
/** The UTF-8 bytes of a text. */
export const byteLength = (text: string): number => encoder.encode(text).length;
/** The UTF-8 bytes of a value as JSON. */
export const jsonBytes = (value: Json): number => byteLength(JSON.stringify(value));

export const isLive = (connection: Connection | undefined): connection is LiveConnection => connection?.stage === "live";

/** Every live connection, with its socket id. */
export function liveSockets(room: RoomState): [string, LiveConnection][] {
  return Object.entries(room.connections).filter((entry): entry is [string, LiveConnection] => isLive(entry[1]));
}

/** The sockets of live connections that pass `filter`. */
export const socketsWhere = (room: RoomState, filter: (connection: LiveConnection, socket: string) => boolean): string[] => liveSockets(room).filter(([socket, connection]) => filter(connection, socket)).map(([socket]) => socket);

export const allSockets = (room: RoomState, except?: string): string[] => socketsWhere(room, (_, socket) => socket !== except);
/** The sockets that follow the log: they have resumed. */
export const syncedSockets = (room: RoomState): string[] => socketsWhere(room, (connection) => connection.synced);
export const spectatorCount = (room: RoomState): number => liveSockets(room).filter(([, connection]) => connection.seat === null).length;
/** The spectators by name, in the order they connected. */
export const watchersOf = (room: RoomState): Watcher[] => liveSockets(room).flatMap(([, connection]) => (connection.seat === null ? [{ publicId: connection.publicId, displayName: connection.name ?? "" }] : []));
export const seatConnected = (room: RoomState, seat: Seat): boolean => liveSockets(room).some(([, connection]) => connection.seat === seat);

export const send = (to: string[], message: ServerMessage): Effect[] => (to.length === 0 ? [] : [{ type: "send", to, message }]);
export const sendTo = (socket: string, message: ServerMessage): Effect[] => send([socket], message);

/** The picture of the room for clients. A deck is never in it. */
export function viewOf(room: RoomState, head: Head): RoomView {
  return {
    code: head.code,
    phase: head.phase === "opening" ? "lobby" : head.phase,
    scenarioId: head.scenarioId,
    difficulty: head.difficulty,
    isPublic: head.isPublic,
    ...(head.isPublic && head.announce === true ? { announce: true } : {}),
    options: head.options,
    seats: head.seats.map((record, at) => ({ seat: at as Seat, publicId: record.publicId, displayName: record.displayName, ready: record.ready, hasDeck: room.decks[at] !== null, face: record.face, connected: seatConnected(room, at as Seat), ...(record.awaySince != null ? { awaySince: record.awaySince } : {}) })),
    spectators: spectatorCount(room),
    watchers: watchersOf(room),
    stamp: head.stamp,
    last: room.log.length,
    stopped: head.stopped,
    repair: head.repair ? { n: head.repair.n, stage: head.repair.stage } : null,
    proposal: head.proposal,
    ...(head.next ? { next: head.next } : {}),
    ...(head.given !== undefined ? { given: head.given } : {}),
    ...(head.dealAt != null ? { dealAt: head.dealAt } : {}),
    after: { ...(head.pick ? { pick: head.pick } : {}), thanks: [head.thanks?.[0] ?? null, head.thanks?.[1] ?? null] },
    talk: { reads: head.seats.map((record) => record.phrases === true), free: head.seats.map((record) => record.free === true) },
    results: true,
    burglar: head.seats.map((record) => record.burglar === true),
    mirror: head.seats.map((record) => record.mirror === true),
    ...(head.startingResources !== undefined ? { startingResources: head.startingResources } : {}),
  };
}

export const roomMessage = (room: RoomState, head: Head): ServerMessage => ({ type: "room", room: viewOf(room, head) });

/** Who is connected, as `presence` says it. */
export function presenceMessage(room: RoomState, head: Head): ServerMessage {
  return { type: "presence", seats: head.seats.map((_, at) => ({ seat: at as Seat, connected: seatConnected(room, at as Seat) })), spectators: spectatorCount(room) };
}

/** The room's row on the account server, or null when there is no room. A room that is over is closed there. */
export function rowOf(room: RoomState): RoomRow | null {
  const head = room.head;
  if (!head) return null;
  const state = head.phase === "over" ? "closed" : head.phase === "playing" ? "playing" : head.seats.length === 2 ? "full" : "open";
  const face = head.seats[0]?.face ?? null;
  return {
    code: head.code,
    state,
    seats: head.seats.map((record) => record.publicId),
    isPublic: head.isPublic,
    scenarioId: head.scenarioId,
    difficulty: head.difficulty,
    ...(head.startingResources !== undefined ? { startingResources: head.startingResources } : {}),
    hostConnected: seatConnected(room, 0),
    heroes: face ? [...face.heroes] : [],
    threat: face?.threat ?? null,
    options: { openHands: head.options.openHands, spectators: head.options.spectators },
    engine: head.stamp.engine,
    announce: head.announce === true,
  };
}

export const sameRow = (a: RoomRow | null, b: RoomRow | null): boolean => a === b || (a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

/** A connection of the state with one field replaced. */
export function withConnection(room: RoomState, socket: string, connection: Connection | null): RoomState {
  const { [socket]: _gone, ...rest } = room.connections;
  return { ...room, connections: connection ? { ...rest, [socket]: connection } : rest };
}

/** A head with a field changed, or the state unchanged when the room has none. */
export function withHead(room: RoomState, change: Partial<Head>): RoomState {
  return room.head ? { ...room, head: { ...room.head, ...change } } : room;
}

/** The other seat of a table. */
export const otherOf = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
