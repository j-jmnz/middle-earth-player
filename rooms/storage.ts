// The room's SQLite tables and what a `store` effect means in them (docs/architecture.md, Room server, Storage). One function writes the ops of an effect, one reads the whole state back after a sleep.
// Everything that must survive a sleep is here: the head (seats, options, stamp, proposal, repair, times), the decks, the log with its checks, the digests that wait, and the game's current start.
import { CHAT_BUFFER, type ChatEntry, ChatPhraseSchema, isPhrase, type Entry, type Json } from "../src/campaign/online/protocol/index.ts";
import type { SqlStorage } from "./env.ts";
import type { Digest, Head, RoomState, SeatDigests, StoreOp } from "./types.ts";

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS log (n INTEGER PRIMARY KEY, entry TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS decks (seat INTEGER PRIMARY KEY, deck TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS digests (n INTEGER NOT NULL, seat INTEGER NOT NULL, digest TEXT NOT NULL, PRIMARY KEY (n, seat))",
  "CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY, seat INTEGER NOT NULL, at INTEGER NOT NULL, text TEXT NOT NULL)",
];
const TABLES = ["meta", "log", "decks", "digests", "chat"];

export function createSchema(sql: SqlStorage): void {
  for (const statement of SCHEMA) sql.exec(statement);
}

/** Writes the ops in order. The caller wraps them in one transaction. */
export function applyOps(sql: SqlStorage, ops: StoreOp[]): void {
  for (const op of ops) {
    switch (op.op) {
      case "head":
        sql.exec("INSERT OR REPLACE INTO meta (key, value) VALUES ('head', ?)", JSON.stringify(op.head));
        break;
      case "base":
        sql.exec("INSERT OR REPLACE INTO meta (key, value) VALUES ('base', ?)", JSON.stringify(op.base));
        break;
      case "deck":
        if (op.deck === null) sql.exec("DELETE FROM decks WHERE seat = ?", op.seat);
        else sql.exec("INSERT OR REPLACE INTO decks (seat, deck) VALUES (?, ?)", op.seat, JSON.stringify(op.deck));
        break;
      case "append":
        sql.exec("INSERT INTO log (n, entry) VALUES (?, ?)", op.entry.n, JSON.stringify(op.entry));
        break;
      case "check":
        sql.exec("UPDATE log SET entry = json_set(entry, '$.check', ?) WHERE n = ?", op.check, op.n);
        break;
      case "void":
        sql.exec("UPDATE log SET entry = json_set(entry, '$.void', json('true')) WHERE n = ?", op.n);
        break;
      case "digest":
        sql.exec("INSERT OR REPLACE INTO digests (n, seat, digest) VALUES (?, ?, ?)", op.n, op.seat, JSON.stringify(op.digest));
        break;
      case "dropDigest":
        sql.exec("DELETE FROM digests WHERE n = ?", op.n);
        break;
      case "dropDigests":
        sql.exec("DELETE FROM digests WHERE n <= ?", op.through);
        break;
      case "chat":
        sql.exec("INSERT OR REPLACE INTO chat (id, seat, at, text) VALUES (?, ?, ?, ?)", op.message.id, op.message.seat, op.message.at, isPhrase(op.message) ? `${PHRASE_MARK}${op.message.say}` : op.message.text);
        sql.exec("DELETE FROM chat WHERE id <= ?", op.message.id - CHAT_BUFFER);
        break;
      case "wipe":
        for (const table of TABLES) sql.exec(`DELETE FROM ${table}`);
        break;
    }
  }
}

/** A stored fixed phrase is its id after this mark in the chat table's text column: the room's cleaned text never holds a control character (`cleanChat`), so no line a player wrote can read as a phrase, and the table needs no new column. */
export const PHRASE_MARK = "\u0001";

function lineOf(id: number, seat: 0 | 1, at: number, text: string): ChatEntry {
  const say = text.startsWith(PHRASE_MARK) ? ChatPhraseSchema.safeParse(text.slice(PHRASE_MARK.length)) : null;
  return say?.success === true ? { id, seat, at, say: say.data } : { id, seat, at, text };
}

const parse = <T>(text: string | number | null | undefined): T => JSON.parse(String(text)) as T;

/** The stored part of the state: the head, the decks, the log, the digests that wait and the game's start. The sockets and the alarm are the shell's. */
export function loadStored(sql: SqlStorage): Pick<RoomState, "head" | "decks" | "log" | "base" | "chat" | "pending"> {
  const meta = new Map(sql.exec("SELECT key, value FROM meta").toArray().map((row) => [String(row["key"]), row["value"]] as const));
  const decks: [Json | null, Json | null] = [null, null];
  for (const row of sql.exec("SELECT seat, deck FROM decks").toArray()) decks[Number(row["seat"]) === 0 ? 0 : 1] = parse<Json>(row["deck"]);
  const pending: Record<number, SeatDigests> = {};
  for (const row of sql.exec("SELECT n, seat, digest FROM digests").toArray()) {
    const n = Number(row["n"]);
    pending[n] = { ...pending[n], [Number(row["seat"]) === 0 ? 0 : 1]: parse<Digest>(row["digest"]) };
  }
  const head = meta.get("head");
  const base = meta.get("base");
  return {
    head: head === undefined ? null : parse<Head>(head),
    decks,
    log: sql.exec("SELECT entry FROM log ORDER BY n").toArray().map((row) => parse<Entry>(row["entry"])),
    base: base === undefined ? null : parse<{ n: number; state: Json }>(base),
    chat: sql.exec("SELECT id, seat, at, text FROM chat ORDER BY id").toArray().map((row): ChatEntry => lineOf(Number(row["id"]), Number(row["seat"]) === 0 ? 0 : 1, Number(row["at"]), String(row["text"]))),
    pending,
  };
}
