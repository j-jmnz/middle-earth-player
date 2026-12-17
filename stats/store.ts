// What the stats database holds and how a row gets in (docs/architecture.md, Statistics). A game is stored under the SHA-256 of its random report key with no account, device or address (migrations/0001_stats.sql).
// A row replaces the held row under the same key when it is at least as trusted (a verified one any, an unverified one an unverified one): the replaced row and its child rows go, and the new one is inserted in the same transaction. An identical row is ignored.
import type { D1Db, D1Statement } from "./env.ts";
import type { GameRow } from "./report-schema.ts";

export type StoreResult = "stored" | "replaced" | "ignored";

/** Whether the seats' decks were all pre-built decks, none, a mix, or not known (a seat the app could not tell). */
export function decksOf(prebuilt: readonly (boolean | null)[]): "prebuilt" | "own" | "mixed" | "unknown" {
  if (prebuilt.some((one) => one === null)) return "unknown";
  if (prebuilt.every(Boolean)) return "prebuilt";
  return prebuilt.some(Boolean) ? "mixed" : "own";
}

/** A seat's line-up: its heroes' codes sorted and joined by a comma. */
export const lineupOf = (seat: readonly string[]): string => [...seat].sort().join(",");

const COLUMNS = ["scenario_id", "kind", "difficulty", "mode_card", "seats", "seat1", "seat2", "decks", "result", "loss_cause", "rounds", "score", "threat1", "threat2", "minutes", "day", "engine_version", "heroes_destroyed"] as const;

/** The values of a row's `games` columns after its key, in `COLUMNS` order. */
function gameValues(row: GameRow): (string | number | null)[] {
  const [first = [], second] = row.heroes;
  return [row.scenarioId, row.kind, row.difficulty, row.modeCard, row.heroes.length, lineupOf(first), second ? lineupOf(second) : null, decksOf(row.prebuilt), row.result, row.lossCause, row.rounds, row.score, row.threats[0] ?? 0, row.threats[1] ?? null, row.minutes, row.day, row.engineVersion, row.heroesDestroyed ?? null];
}

function insertStatements(db: D1Db, row: GameRow, verified: boolean): D1Statement[] {
  const statements: D1Statement[] = [
    db
      .prepare(`INSERT OR IGNORE INTO games (run, ${COLUMNS.join(", ")}, verified) VALUES (${"?, ".repeat(COLUMNS.length + 1)}?)`)
      .bind(row.run, ...gameValues(row), verified ? 1 : 0),
  ];
  row.heroes.forEach((seat, index) => {
    for (const code of seat) statements.push(db.prepare("INSERT OR IGNORE INTO game_heroes (run, seat, code) VALUES (?, ?, ?)").bind(row.run, index + 1, code));
  });
  for (const [name, count] of Object.entries(row.enemiesDestroyed ?? {})) statements.push(db.prepare("INSERT OR IGNORE INTO game_enemies (run, name, count) VALUES (?, ?, ?)").bind(row.run, name, count));
  for (const id of row.feats) statements.push(db.prepare("INSERT OR IGNORE INTO game_feats (run, id) VALUES (?, ?)").bind(row.run, id));
  return statements;
}

const sorted = (list: readonly string[]): string => JSON.stringify([...list].sort());

/** Whether the held game under `row.run` is this very row: the same columns and the same lists, so an upload sent twice changes nothing and writes nothing. */
async function holds(db: D1Db, row: GameRow): Promise<boolean> {
  const held = await db.prepare(`SELECT ${COLUMNS.join(", ")} FROM games WHERE run = ?`).bind(row.run).first<Record<string, string | number | null>>();
  if (!held || JSON.stringify(COLUMNS.map((column) => held[column])) !== JSON.stringify(gameValues(row))) return false;
  const heroes = (await db.prepare("SELECT seat, code FROM game_heroes WHERE run = ?").bind(row.run).all<{ seat: number; code: string }>()).results;
  const enemies = (await db.prepare("SELECT name, count FROM game_enemies WHERE run = ?").bind(row.run).all<{ name: string; count: number }>()).results;
  const feats = (await db.prepare("SELECT id FROM game_feats WHERE run = ?").bind(row.run).all<{ id: string }>()).results;
  return (
    sorted(heroes.map((one) => `${one.seat}:${one.code}`)) === sorted(row.heroes.flatMap((seat, index) => seat.map((code) => `${index + 1}:${code}`))) &&
    sorted(enemies.map((one) => `${one.name}:${one.count}`)) === sorted(Object.entries(row.enemiesDestroyed ?? {}).map(([name, count]) => `${name}:${count}`)) &&
    sorted(feats.map((one) => one.id)) === sorted(row.feats)
  );
}

/**
 * Stores one validated row. `verified` is the path's word (an online save, the multiplayer server), never the row's. A row replaces the held row under the same key when it is at least as trusted (a verified row any,
 * an unverified row an unverified one): a game an Undo took back and the player finished again is one game with its last result. The held rows and their child rows go in the same batch. A row identical to the held one
 * writes nothing, and an unverified row never replaces a verified one.
 */
export async function storeRow(db: D1Db, row: GameRow, verified: boolean): Promise<StoreResult> {
  const held = await db.prepare("SELECT verified FROM games WHERE run = ?").bind(row.run).first<{ verified: number }>();
  if (held && held.verified === 1 && !verified) return "ignored";
  if (held && (held.verified === 1) === verified && (await holds(db, row))) return "ignored";
  const clear: D1Statement[] = held
    ? [
        db.prepare("DELETE FROM game_heroes WHERE run = ?").bind(row.run),
        db.prepare("DELETE FROM game_enemies WHERE run = ?").bind(row.run),
        db.prepare("DELETE FROM game_feats WHERE run = ?").bind(row.run),
        db.prepare("DELETE FROM games WHERE run = ?").bind(row.run),
      ]
    : [];
  await db.batch([...clear, ...insertStatements(db, row, verified)]);
  return held ? "replaced" : "stored";
}

export type SignalPeriod = "day" | "week" | "month" | "ever";

/** Adds one to the counter of a period and slot for a kind of app and version. No row names a device. */
export function countStatement(db: D1Db, period: SignalPeriod, slot: string, app: string, version: string): D1Statement {
  return db.prepare("INSERT INTO signals (period, slot, app, version, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT (period, slot, app, version) DO UPDATE SET n = n + 1").bind(period, slot, app, version);
}

/** The document the daily job last wrote, as text with the time it was made, or null before its first run. */
export async function readTotals(db: D1Db): Promise<{ body: string; madeAt: number } | null> {
  const row = await db.prepare("SELECT body, made_at FROM totals WHERE id = 1").first<{ body: string; made_at: number }>();
  return row ? { body: row.body, madeAt: Number(row.made_at) } : null;
}

export async function writeTotals(db: D1Db, madeAt: number, body: string): Promise<void> {
  await db.prepare("INSERT INTO totals (id, made_at, body) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET made_at = excluded.made_at, body = excluded.body").bind(madeAt, body).run();
}
