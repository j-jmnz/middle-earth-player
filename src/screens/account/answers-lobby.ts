// The answers of the public tables' routes read into types (accounts/routes-lobby.ts, routes-blocks.ts; docs/architecture.md, Accounts, Public tables). Every answer is checked here: one that is not what the server documents is `null`.
import { asRecord } from "./facts";

const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;
const ROOM_CODE = /^[A-Za-z0-9_-]{22}$/;
const HERO = /^[A-Za-z0-9_-]{1,24}$/;

/** A table of the public list. `guest` is the second seat's name once there is one. */
export type PublicTable = {
  code: string;
  state: "open" | "full" | "playing";
  scenarioId: string;
  difficulty: string | null;
  /** The resources each hero starts with at a house rule table; absent for a table as printed. */
  startingResources?: number;
  host: { publicId: string; displayName: string };
  guest: string | null;
  heroes: string[];
  threat: number | null;
  options: { openHands: boolean; spectators: boolean };
  engine: number;
  createdAt: number;
  updatedAt: number;
};

/** The answer of `GET /rooms/public`: the server's clock and the tables. */
export type PublicList = { now: number; tables: PublicTable[] };

/** The house rule number of an answer: a whole number from 1 to 3, else none (a value this app does not know is read as a table as printed). */
export const resourcesIn = (value: unknown): { startingResources?: number } => (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 3 ? { startingResources: value } : {});

const whole = (value: unknown, max: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
const name = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 100;

function parseTable(value: unknown): PublicTable | null {
  const row = asRecord(value);
  const host = asRecord(row?.["host"]);
  const options = asRecord(row?.["options"]);
  if (!row || !host || !options) return null;
  const { code, state, scenarioId, difficulty, guest, heroes, threat, engine, createdAt, updatedAt } = row;
  if (typeof code !== "string" || !ROOM_CODE.test(code) || (state !== "open" && state !== "full" && state !== "playing")) return null;
  if (typeof scenarioId !== "string" || scenarioId.length === 0 || scenarioId.length > 64) return null;
  if (difficulty !== null && (typeof difficulty !== "string" || difficulty.length > 24)) return null;
  if (typeof host["publicId"] !== "string" || !PUBLIC_ID.test(host["publicId"]) || !name(host["displayName"])) return null;
  if (guest !== null && !name(guest)) return null;
  if (!Array.isArray(heroes) || heroes.length > 4 || heroes.some((hero) => typeof hero !== "string" || !HERO.test(hero))) return null;
  if (threat !== null && !whole(threat, 100)) return null;
  if (typeof options["openHands"] !== "boolean" || typeof options["spectators"] !== "boolean") return null;
  if (!whole(engine, 1e6) || !whole(createdAt, 1e15) || !whole(updatedAt, 1e15)) return null;
  return {
    code,
    state,
    scenarioId,
    difficulty,
    ...resourcesIn(row["startingResources"]),
    host: { publicId: host["publicId"], displayName: host["displayName"] },
    guest,
    heroes: heroes as string[],
    threat,
    options: { openHands: options["openHands"], spectators: options["spectators"] },
    engine,
    createdAt,
    updatedAt,
  };
}

export function parsePublicList(body: unknown): PublicList | null {
  const row = asRecord(body);
  const list = row?.["tables"];
  if (!row || !whole(row["now"], 1e15) || !Array.isArray(list) || list.length > 100) return null;
  const tables: PublicTable[] = [];
  for (const item of list as unknown[]) {
    const table = parseTable(item);
    if (!table) return null;
    tables.push(table);
  }
  return { now: row["now"], tables };
}

/** One blocked player of `GET /blocks`. */
export type BlockedPlayer = { publicId: string; displayName: string | null; blockedAt: number };

export function parseBlocks(body: unknown): BlockedPlayer[] | null {
  const list = asRecord(body)?.["blocks"];
  if (!Array.isArray(list) || list.length > 200) return null;
  const rows: BlockedPlayer[] = [];
  for (const item of list as unknown[]) {
    const row = asRecord(item);
    if (!row || typeof row["publicId"] !== "string" || !PUBLIC_ID.test(row["publicId"]) || !(row["displayName"] === null || name(row["displayName"])) || !whole(row["blockedAt"], 1e15)) return null;
    rows.push({ publicId: row["publicId"], displayName: row["displayName"], blockedAt: row["blockedAt"] });
  }
  return rows;
}

/** What the invite page shows of a table before a sign-in (`GET /rooms/preview`). */
export type TablePreview = { scenarioId: string; difficulty: string | null; startingResources?: number; hostName: string; heroes: string[]; threat: number | null };

export function parsePreview(body: unknown): TablePreview | null {
  const row = asRecord(body);
  if (!row) return null;
  const { scenarioId, difficulty, hostName, heroes, threat } = row;
  if (typeof scenarioId !== "string" || scenarioId.length === 0 || scenarioId.length > 64 || !name(hostName)) return null;
  if (difficulty !== null && (typeof difficulty !== "string" || difficulty.length > 24)) return null;
  if (!Array.isArray(heroes) || heroes.length > 4 || heroes.some((hero) => typeof hero !== "string" || !HERO.test(hero))) return null;
  if (threat !== null && !whole(threat, 100)) return null;
  return { scenarioId, difficulty, ...resourcesIn(row["startingResources"]), hostName, heroes: heroes as string[], threat };
}
