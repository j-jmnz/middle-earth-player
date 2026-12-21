// The table of rooms in D1 (migrations/0008_rooms.sql): one row for each room with its seats, written by the room server through `RoomDesk` (room-desk.ts) and read for the player's own tables. A row holds what the
// lobby and the Scenarios tab show and nothing else: no intent, no deck, no chat. The seats name accounts; a message outside this server names the public id (store-profiles.ts).
import type { D1Db } from "./env.ts";
import { MAX_OPEN_ROOMS, ROOM_ROW_MS } from "./limits.ts";
import { isRoomCode } from "./room-code.ts";
import { makeShortCode } from "./short-code.ts";
import { accountOfPublicId, PUBLIC_ID } from "./store-profiles.ts";

export const ROOM_STATES = ["open", "full", "playing", "closed"] as const;
export type RoomState = (typeof ROOM_STATES)[number];

/** What the room server writes for a room: the whole row, so a write is the same whatever came before it. `seats` are public ids, the host's first. */
export interface RoomWrite {
  code: string;
  state: RoomState;
  seats: string[];
  isPublic: boolean;
  scenarioId: string;
  difficulty: string | null;
  /** The resources each hero starts with at a house rule table (1 to 3, never the number the difficulty prints); absent for a table as printed. */
  startingResources?: number;
  hostConnected: boolean;
  /** The host's heroes (card codes) and starting threat from the deck face the host sent; empty and null before one. */
  heroes: string[];
  threat: number | null;
  options: { openHands: boolean; spectators: boolean };
  /** The engine version of the room's stamp. */
  engine: number;
  /** Whether the bot posts the table while it waits for a player (a public table only). */
  announce: boolean;
}

export type WriteOutcome = { ok: true } | { ok: false; reason: "bad_row" | "unknown_player" | "too_many_rooms" | "host_changed" };

const SCENARIO = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DIFFICULTY = /^[A-Za-z0-9 _-]{1,24}$/;
const HERO = /^[A-Za-z0-9_-]{1,24}$/;

/** Whether `count` is a house rule number of `difficulty`: 2 or 3 on Easy (it prints 1), 1 to 3 on Normal (it prints 0), none on Nightmare. The room server holds the same rule (`houseRuleAllowed`, the protocol folder); `scripts/rooms/contract.test.ts` keeps the two equal. */
export function houseRuleAllowed(difficulty: string | null, count: number): boolean {
  if (difficulty === "Easy") return count === 2 || count === 3;
  return difficulty === "Normal" && count >= 1 && count <= 3;
}

/** The row a value says, or null when it is not one. The room server is trusted, but a call is checked as a request is. */
export function readRoomWrite(value: unknown): RoomWrite | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const { code, state, seats, isPublic, scenarioId, difficulty, hostConnected, heroes, threat, options, engine, announce, startingResources } = row;
  if (!isRoomCode(code) || typeof state !== "string" || !(ROOM_STATES as readonly string[]).includes(state)) return null;
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > 2 || seats.some((id) => typeof id !== "string" || !PUBLIC_ID.test(id)) || new Set(seats).size !== seats.length) return null;
  if (typeof isPublic !== "boolean" || typeof hostConnected !== "boolean") return null;
  if (typeof scenarioId !== "string" || !SCENARIO.test(scenarioId)) return null;
  if (difficulty !== null && (typeof difficulty !== "string" || !DIFFICULTY.test(difficulty))) return null;
  if (!Array.isArray(heroes) || heroes.length > 4 || heroes.some((hero) => typeof hero !== "string" || !HERO.test(hero))) return null;
  if (threat !== null && (typeof threat !== "number" || !Number.isInteger(threat) || threat < 0 || threat > 100)) return null;
  if (typeof options !== "object" || options === null || typeof (options as Record<string, unknown>)["openHands"] !== "boolean" || typeof (options as Record<string, unknown>)["spectators"] !== "boolean") return null;
  if (typeof engine !== "number" || !Number.isInteger(engine) || engine < 0 || typeof announce !== "boolean") return null;
  // The number is a house rule number of the difficulty or absent: a row as printed carries none.
  if (startingResources !== undefined && (typeof startingResources !== "number" || !Number.isInteger(startingResources) || !houseRuleAllowed(difficulty, startingResources))) return null;
  const { openHands, spectators } = options as { openHands: boolean; spectators: boolean };
  return { code, state: state as RoomState, seats: seats as string[], isPublic, scenarioId, difficulty, ...(startingResources === undefined ? {} : { startingResources }), hostConnected, heroes: heroes as string[], threat, options: { openHands, spectators }, engine, announce };
}

/** How many rooms the account hosts that are not closed. */
export async function hostedOpen(db: D1Db, accountId: string): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS total FROM room_seats JOIN rooms ON rooms.code = room_seats.room_code WHERE room_seats.account_id = ? AND room_seats.seat = 0 AND rooms.state <> 'closed'")
    .bind(accountId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

/** How many codes a write draws when another open room holds each. There are 24^6 codes and a few open rooms, so a second clash in a row does not happen. */
const SHORT_CODE_TRIES = 8;

function roomStatements(db: D1Db, row: RoomWrite, accounts: string[], shortCode: string | null, now: number) {
  return [
    db
      .prepare(
        "INSERT INTO rooms (code, state, is_public, scenario_id, difficulty, starting_resources, host_connected, heroes, threat, open_hands, spectators, engine, announce, short_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (code) DO UPDATE SET state = excluded.state, is_public = excluded.is_public, scenario_id = excluded.scenario_id, difficulty = excluded.difficulty, starting_resources = excluded.starting_resources, host_connected = excluded.host_connected, heroes = excluded.heroes, threat = excluded.threat, open_hands = excluded.open_hands, spectators = excluded.spectators, engine = excluded.engine, announce = excluded.announce, short_code = excluded.short_code, updated_at = excluded.updated_at",
      )
      .bind(row.code, row.state, row.isPublic ? 1 : 0, row.scenarioId, row.difficulty, row.startingResources ?? null, row.hostConnected ? 1 : 0, JSON.stringify(row.heroes), row.threat, row.options.openHands ? 1 : 0, row.options.spectators ? 1 : 0, row.engine, row.announce ? 1 : 0, shortCode, now, now),
    db.prepare("DELETE FROM room_seats WHERE room_code = ?").bind(row.code),
    ...accounts.map((accountId, seat) => db.prepare("INSERT INTO room_seats (room_code, seat, account_id) VALUES (?, ?, ?)").bind(row.code, seat, accountId)),
  ];
}

/**
 * Writes a room: creates it or replaces its row and its seats in one batch. The first write of a room (not a closed one) is refused when the host is at `MAX_OPEN_ROOMS`, so a burst of tickets cannot open more.
 * The host of a room does not change: a later write whose first seat is another player is refused. A public id that no account holds is refused.
 */
export async function writeRoom(db: D1Db, row: RoomWrite, now: number): Promise<WriteOutcome> {
  const accounts: string[] = [];
  for (const publicId of row.seats) {
    const accountId = await accountOfPublicId(db, publicId);
    if (!accountId) return { ok: false, reason: "unknown_player" };
    accounts.push(accountId);
  }
  const host = accounts[0] ?? "";
  const existing = await db.prepare("SELECT short_code FROM rooms WHERE code = ?").bind(row.code).first<{ short_code: string | null }>();
  if (existing) {
    const first = await db.prepare("SELECT account_id FROM room_seats WHERE room_code = ? AND seat = 0").bind(row.code).first<{ account_id: string }>();
    if (row.state !== "closed" && first?.account_id !== host) return { ok: false, reason: "host_changed" };
  } else if (row.state !== "closed" && (await hostedOpen(db, host)) >= MAX_OPEN_ROOMS) {
    return { ok: false, reason: "too_many_rooms" };
  }
  // The short code lives while the room is open: the row keeps the one it has, an open row without one gets a new code, and any other state clears it (migrations/0013_short_codes.sql).
  let shortCode: string | null = row.state === "open" ? (existing?.short_code ?? makeShortCode()) : null;
  const made = row.state === "open" && !existing?.short_code;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await db.batch(roomStatements(db, row, accounts, shortCode, now));
      break;
    } catch (error) {
      // A code another open room holds: draw another. Any other failure, and a run of clashes, is the caller's.
      if (!made || attempt >= SHORT_CODE_TRIES || !String((error as { message?: unknown } | null)?.message).includes("short_code")) throw error;
      shortCode = makeShortCode();
    }
  }
  return { ok: true };
}

/** Deletes a room's row and its seats. False when there was none. */
export async function deleteRoom(db: D1Db, code: string): Promise<boolean> {
  const results = await db.batch([db.prepare("DELETE FROM room_seats WHERE room_code = ?").bind(code), db.prepare("DELETE FROM rooms WHERE code = ?").bind(code), db.prepare("DELETE FROM reminders WHERE room_code = ?").bind(code)]);
  const rooms = results[1] as { meta: { changes: number } };
  return rooms.meta.changes > 0;
}

/** The other player of a table: where they sit, their public id and the name they picked (null until they pick one). */
export interface TableSeat {
  seat: number;
  publicId: string;
  displayName: string | null;
}

export interface Table {
  code: string;
  state: RoomState;
  isPublic: boolean;
  scenarioId: string;
  difficulty: string | null;
  hostConnected: boolean;
  updatedAt: number;
  /** The seat the account holds. */
  mySeat: number;
  other: TableSeat | null;
  /** The short code of a table the account hosts while it is open (one seat held), else null. */
  shortCode: string | null;
}

interface TableRow {
  code: string;
  state: RoomState;
  is_public: number;
  scenario_id: string;
  difficulty: string | null;
  host_connected: number;
  updated_at: number;
  my_seat: number;
  short_code: string | null;
}

/** The most tables a list holds: a player hosts five and sits as a guest in a few more. */
const MAX_TABLES = 50;

/** The rooms where one of the seats is the account's and the state is not closed, newest first, each with the other seat. */
export async function listTables(db: D1Db, accountId: string): Promise<Table[]> {
  const rooms = await db
    .prepare(
      "SELECT rooms.code, rooms.state, rooms.is_public, rooms.scenario_id, rooms.difficulty, rooms.host_connected, rooms.updated_at, rooms.short_code, mine.seat AS my_seat FROM room_seats AS mine JOIN rooms ON rooms.code = mine.room_code WHERE mine.account_id = ? AND rooms.state <> 'closed' ORDER BY rooms.updated_at DESC, rooms.code LIMIT ?",
    )
    .bind(accountId, MAX_TABLES)
    .all<TableRow>();
  const others = await db
    .prepare(
      "SELECT room_seats.room_code, room_seats.seat, profiles.public_id, profiles.display_name FROM room_seats JOIN profiles ON profiles.account_id = room_seats.account_id WHERE room_seats.account_id <> ? AND room_seats.room_code IN (SELECT room_code FROM room_seats WHERE account_id = ?)",
    )
    .bind(accountId, accountId)
    .all<{ room_code: string; seat: number; public_id: string; display_name: string | null }>();
  const seatOf = new Map(others.results.map((other) => [other.room_code, { seat: other.seat, publicId: other.public_id, displayName: other.display_name }]));
  return rooms.results.map((room) => ({
    code: room.code,
    state: room.state,
    isPublic: room.is_public === 1,
    scenarioId: room.scenario_id,
    difficulty: room.difficulty,
    hostConnected: room.host_connected === 1,
    updatedAt: room.updated_at,
    mySeat: room.my_seat,
    other: seatOf.get(room.code) ?? null,
    shortCode: room.my_seat === 0 ? room.short_code : null,
  }));
}

/** The daily run's backstop: deletes the rows of rooms that nothing wrote for `ROOM_ROW_MS` (the room server deletes its own rooms and their rows well before). */
export async function purgeRooms(db: D1Db, now: number): Promise<void> {
  const cutoff = now - ROOM_ROW_MS;
  await db.prepare("DELETE FROM room_seats WHERE room_code IN (SELECT code FROM rooms WHERE updated_at <= ?)").bind(cutoff).run();
  await db.prepare("DELETE FROM rooms WHERE updated_at <= ?").bind(cutoff).run();
}

/** What a ticket to watch a table needs of its row: whether it is not closed and takes spectators, and whether the account holds one of its seats. Null for a room with no row. */
export async function watchFacts(db: D1Db, code: string, accountId: string): Promise<{ open: boolean; seated: boolean } | null> {
  const row = await db.prepare("SELECT state, spectators FROM rooms WHERE code = ?").bind(code).first<{ state: string; spectators: number }>();
  if (!row) return null;
  const seat = await db.prepare("SELECT 1 AS found FROM room_seats WHERE room_code = ? AND account_id = ?").bind(code, accountId).first<{ found: number }>();
  return { open: row.state !== "closed" && row.spectators === 1, seated: seat !== null };
}

/** Whether both seats of the room are held. */
export async function heldBoth(db: D1Db, code: string): Promise<boolean> {
  const row = await db.prepare("SELECT COUNT(*) AS total FROM room_seats WHERE room_code = ?").bind(code).first<{ total: number }>();
  return (row?.total ?? 0) >= 2;
}

/** The long code of the open room that holds this short code, or null. A room that is full, playing or closed holds none. */
export async function roomOfShortCode(db: D1Db, shortCode: string): Promise<string | null> {
  const row = await db.prepare("SELECT code FROM rooms WHERE short_code = ? AND state = 'open'").bind(shortCode).first<{ code: string }>();
  return row?.code ?? null;
}
