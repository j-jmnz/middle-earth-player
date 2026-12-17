// The backup file's pure parts (docs/brief.md, Persistence and shipping): its name, what makes a file a SQLite database, how its migration
// history compares with this build's, and the sentences a refused file is told. No database and no browser here, so tests can reach it.

import { wordsNow } from "../../../ui/words";

const MAGIC = "SQLite format 3\u0000";

/**
 * The Settings button's own words: one sentence per reason a restore is refused, in the language of the table (src/ui/words/messages/en/settings-pages.po) at the moment it is read. A getter, so the sentence a
 * restore refuses with is the language the player has now, and the callers (the account's too) read `REFUSALS[reason]` as before.
 */
export const REFUSALS = {
  get notDatabase() {
    return wordsNow().refusalNotDatabase;
  },
  get noSaves() {
    return wordsNow().refusalNoSaves;
  },
  get newer() {
    return wordsNow().refusalNewer;
  },
  get damaged() {
    return wordsNow().refusalDamaged;
  },
  get unreadable() {
    return wordsNow().refusalUnreadable;
  },
  get failed() {
    return wordsNow().refusalFailed;
  },
};

export type Refusal = keyof typeof REFUSALS;

/** `middle-earth-player-2026-11-16.backup`, in the computer's own date. */
export function backupFileName(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `middle-earth-player-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.backup`;
}

/** Whether the bytes start as a SQLite database does. */
export function hasSqliteHeader(bytes: Uint8Array): boolean {
  if (bytes.length < MAGIC.length) return false;
  for (let i = 0; i < MAGIC.length; i += 1) {
    if (bytes[i] !== MAGIC.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Where a file's applied migrations (their `created_at`, the journal's `when`) stand against this build's, compared as sets: `newer` when it holds one this
 * build does not know (a later one, or an earlier one from a line this build never had: either way it is not this build's to migrate), `current` when it holds
 * them all, `older` when it lacks some (they are run on the copy before anything is replaced).
 */
export function schemaVerdict(applied: readonly number[], known: readonly number[]): "newer" | "current" | "older" {
  const knownSet = new Set(known);
  if (applied.some((when) => !knownSet.has(when))) return "newer";
  const appliedSet = new Set(applied);
  return known.every((when) => appliedSet.has(when)) ? "current" : "older";
}

/**
 * The tables a restore leaves as they are on this computer: they describe files and the catalog stored here, not the player's games, and `online_games` holds copies of the rooms this device sits at: the room is the truth, so
 * a file's copies are never put in their place and a restore never deletes this device's own.
 */
export const KEPT_TABLES: readonly string[] = ["meta", "booklets", "image_files", "online_games"];

/** The tables a restore merges and never empties: the file's rows are added to the device's, and no row goes (`feats`, backup-db.ts). */
export const MERGED_TABLES: readonly string[] = ["feats"];

/** The tables a restore replaces, from the ones the live database has. */
export function restoredTables(live: readonly string[]): string[] {
  return live.filter((name) => !KEPT_TABLES.includes(name) && !MERGED_TABLES.includes(name) && !name.startsWith("sqlite_") && !name.startsWith("__drizzle"));
}

/** A row of the file's `sqlite_master`. */
export type SchemaRow = { type: string | null; name: string | null; rootpage: number | null; sql: string | null };

// What this app's own schema holds: tables, and indexes (one made for a constraint has no SQL).
const OWN_SQL = /^\s*CREATE\s+(TABLE|(UNIQUE\s+)?INDEX)\s/i;

/**
 * Whether the file's schema holds something the app never makes: a trigger, a view or a virtual table. Each one runs code or SQL of the file's choice
 * when a table is read or written, so a file with one is not a backup. A table and an index have a page of their own and SQL that creates one; a view, a
 * trigger and a virtual table have no page, whatever their row calls them.
 */
export function hasForeignSchema(rows: readonly SchemaRow[]): boolean {
  return rows.some((row) => {
    if (row.type !== "table" && row.type !== "index") return true;
    if (!row.rootpage) return true;
    if (row.sql === null) return row.type !== "index";
    return !OWN_SQL.test(row.sql) || /^\s*CREATE\s+VIRTUAL\s/i.test(row.sql);
  });
}
