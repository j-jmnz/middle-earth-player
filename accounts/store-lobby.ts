// The public list and the invite preview, read from the table of rooms (migrations/0008_rooms.sql, 0009_public_tables.sql; docs/architecture.md, Accounts, Public tables). Both give a row only what the screen shows: a public
// id (never an account id), a display name, the scenario, the heroes' card codes, the options and the times. No deck, no seat ticket and no email is in a row.
import type { D1Db } from "./env.ts";
import { JUST_FILLED_MS, MAX_PUBLIC_TABLES } from "./limits.ts";
import { blockEitherWay } from "./store-blocks.ts";
import type { RoomState } from "./store-rooms.ts";

/** One row of the public list. `guest` is the second seat's name once there is one (a table that just filled, or is in play). */
export interface PublicTable {
  code: string;
  state: Exclude<RoomState, "closed">;
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, for a caller that reads it; absent for a table as printed. */
  startingResources?: number;
  host: { publicId: string; displayName: string };
  guest: string | null;
  heroes: string[];
  threat: number | null;
  options: { openHands: boolean; spectators: boolean };
  engine: number;
  createdAt: number;
  updatedAt: number;
}

interface Row {
  code: string;
  state: Exclude<RoomState, "closed">;
  scenario_id: string;
  difficulty: string | null;
  starting_resources: number | null;
  heroes: string;
  threat: number | null;
  open_hands: number;
  spectators: number;
  engine: number;
  created_at: number;
  updated_at: number;
  host_public_id: string;
  host_name: string;
  guest_name: string | null;
}

/** The heroes a row stores (a JSON list of codes the room checked), or none when the text is not one. */
export function heroesOf(text: string): string[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter((hero): hero is string => typeof hero === "string").slice(0, 4) : [];
  } catch {
    return [];
  }
}

const SELECT = `SELECT rooms.code, rooms.state, rooms.scenario_id, rooms.difficulty, rooms.starting_resources, rooms.heroes, rooms.threat, rooms.open_hands, rooms.spectators, rooms.engine, rooms.created_at, rooms.updated_at,
  host.public_id AS host_public_id, host.display_name AS host_name, guest.display_name AS guest_name
  FROM rooms
  JOIN room_seats AS first ON first.room_code = rooms.code AND first.seat = 0
  JOIN profiles AS host ON host.account_id = first.account_id
  LEFT JOIN room_seats AS second ON second.room_code = rooms.code AND second.seat = 1
  LEFT JOIN profiles AS guest ON guest.account_id = second.account_id`;

/**
 * The public tables the reader may see, the ones that wait longest first: a public table that waits for a player with its host connected, one that filled within `JUST_FILLED_MS` (marked Just filled, so a row does not
 * vanish under a finger) and one in play with Spectators on. Left out: the reader's own tables (the player's own list has them), a table whose host is away, and every table with a seat held by a player the reader blocked
 * or who blocked the reader. At most `MAX_PUBLIC_TABLES`. The filters run in the app, over this list.
 */
export async function listPublic(db: D1Db, readerId: string, now: number, readsResources = false): Promise<PublicTable[]> {
  const found = await db
    .prepare(
      `${SELECT}
  WHERE rooms.is_public = 1 AND host.display_name IS NOT NULL${readsResources ? "" : " AND rooms.starting_resources IS NULL"}
    AND ((rooms.state = 'open' AND rooms.host_connected = 1) OR (rooms.state = 'full' AND rooms.updated_at > ?) OR (rooms.state = 'playing' AND rooms.spectators = 1))
    AND NOT EXISTS (SELECT 1 FROM room_seats AS mine WHERE mine.room_code = rooms.code AND mine.account_id = ?)
    AND NOT EXISTS (SELECT 1 FROM room_seats AS seated JOIN blocks ON ${blockEitherWay("?", "seated")} WHERE seated.room_code = rooms.code)
  ORDER BY rooms.created_at, rooms.code LIMIT ?`,
    )
    .bind(now - JUST_FILLED_MS, readerId, readerId, readerId, MAX_PUBLIC_TABLES)
    .all<Row>();
  return found.results.map((row) => tableOf(row, readsResources));
}

function tableOf(row: Row, readsResources: boolean): PublicTable {
  return {
    code: row.code,
    state: row.state,
    scenarioId: row.scenario_id,
    difficulty: row.difficulty,
    ...(readsResources && row.starting_resources !== null ? { startingResources: row.starting_resources } : {}),
    host: { publicId: row.host_public_id, displayName: row.host_name },
    guest: row.guest_name,
    heroes: heroesOf(row.heroes),
    threat: row.threat,
    options: { openHands: row.open_hands === 1, spectators: row.spectators === 1 },
    engine: row.engine,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** What the invite page shows of a table before any sign-in: the scenario, the difficulty, the host's name and the heroes. */
export interface Preview {
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, for a caller that reads it; absent for a table as printed. */
  startingResources?: number;
  hostName: string;
  heroes: string[];
  threat: number | null;
}

/** The preview of a room that is not closed, or null: a code that names no room and a closed room read the same. */
export async function previewOf(db: D1Db, code: string, readsResources = false): Promise<Preview | null> {
  const row = await db.prepare(`${SELECT} WHERE rooms.code = ? AND rooms.state <> 'closed' AND host.display_name IS NOT NULL`).bind(code).first<Row>();
  return row ? { scenarioId: row.scenario_id, difficulty: row.difficulty, ...(readsResources && row.starting_resources !== null ? { startingResources: row.starting_resources } : {}), hostName: row.host_name, heroes: heroesOf(row.heroes), threat: row.threat } : null;
}
