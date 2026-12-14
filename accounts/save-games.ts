// The games of an online save (docs/architecture.md, Accounts, The online save; docs/plans/anonymous-statistics.md, What a game row holds). After `PUT /save` has stored the file and answered, the account server
// reads the `runs` table of the same bytes and the ids and run ids of the `feats` table (the earned feats and the printed achievements), builds a game row for each finished game and hands the rows to the
// stats Worker's `Ingest` through the `STATS` service binding. It reads no other table and no other column of those two. The row's key is the SHA-256 of the run's random report key (the `report_key` column, made on the device; stats/run-hash.ts): no account id, session,
// address or time of upload goes with it, and the server keeps nothing of what it read. A run that was back-filled, or has no `setup`, or no report key (a save from an app older than 0016), gives no row. The work runs after the answer (`Call.after`), catches every
// failure and logs nothing: an upload is never changed, slowed or failed by it.
import type { Env } from "./env.ts";
import { MAX_STATS_ROWS } from "./limits.ts";
import { Database, type Value } from "./sqlite-read.ts";
import { addFeat, buildRow, type BuiltRow } from "../stats/game-row.ts";
import { MAX_BATCH } from "../stats/limits.ts";
import { runHash } from "../stats/run-hash.ts";

/** The columns of `runs` that are read, and the only ones. */
export const RUN_COLUMNS = ["id", "kind", "scenario_id", "result", "loss_cause", "heroes", "rounds", "threats", "score", "ended_at", "active_ms", "engine_version", "backfilled", "setup", "play", "report_key"] as const;
/** The columns of `feats` that are read, and the only ones: a feat's id and the run that earned it. */
export const FEAT_COLUMNS = ["id", "run_id"] as const;
/** The least bytes a row of each table takes in a file (the reader's cap on the rows a file can hold, sqlite-read.ts): a `runs` row has 15 or more columns and a few text ones, a `feats` row an id, a time and a run. Under the real minimum of every `user.db` the app wrote. */
const RUN_MIN_ROW_BYTES = 32;
const FEAT_MIN_ROW_BYTES = 8;

function json(value: Value): unknown {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

/** The game row of one `runs` row (id not yet hashed), or null for a run that was back-filled, has no `setup`, or lacks a field a row needs: the shared builder (stats/game-row.ts) reads the parsed columns. */
function rowOf(values: Value[], feats: ReadonlyMap<string, string[]>): BuiltRow | null {
  const [id, kind, scenarioId, result, lossCause, heroes, rounds, threats, score, endedAt, activeMs, engineVersion, backfilled, setup, play, reportKey] = values;
  return buildRow(
    { id, reportKey, kind, scenarioId, result, lossCause, heroes: json(heroes ?? null), rounds, threats: json(threats ?? null), score, endedAt, activeMs, engineVersion, backfilled: backfilled !== 0, setup: json(setup ?? null), play: json(play ?? null) },
    typeof id === "string" ? (feats.get(id) ?? []) : [],
  );
}

/** The feats each run earned (stats/game-row.ts, `addFeat`): only a feat of the app's lists is kept, so a file full of other rows holds nothing. */
function featsOf(database: Database): Map<string, string[]> {
  const byRun = new Map<string, string[]>();
  database.read("feats", FEAT_COLUMNS, ([id, runId]) => addFeat(byRun, id, runId), FEAT_MIN_ROW_BYTES);
  return byRun;
}

/** Keeps the `max` newest of `rows` (by `endedAt`) once the list has grown to twice that, so a table of many games never holds more than `2 * max` built rows. */
function trim(rows: BuiltRow[], max: number): void {
  if (rows.length < 2 * max) return;
  rows.sort((a, b) => b.endedAt - a.endedAt);
  rows.length = max;
}

/** The rows of the finished games of a backup file, newest first, at most `MAX_STATS_ROWS`, each keyed by the hash of its run's report key. A file with no `runs` table gives none; a file that cannot be read, or holds more rows than its size allows, throws. */
export async function gameRows(bytes: Uint8Array): Promise<Record<string, unknown>[]> {
  const database = new Database(bytes);
  const feats = featsOf(database);
  const built: BuiltRow[] = [];
  database.read(
    "runs",
    RUN_COLUMNS,
    (values) => {
      const one = rowOf(values, feats);
      if (!one) return;
      built.push(one);
      trim(built, MAX_STATS_ROWS);
    },
    RUN_MIN_ROW_BYTES,
  );
  built.sort((a, b) => b.endedAt - a.endedAt);
  return Promise.all(built.slice(0, MAX_STATS_ROWS).map(async ({ key, row }) => ({ run: await runHash(key), ...row })));
}

/**
 * Hands the games of the file just stored to the stats Worker, `MAX_BATCH` rows a call. Nothing here may reach the upload's answer: with no `STATS` binding nothing is read, and any failure (a file that does not
 * read, a call that throws) ends the work quietly. The cause is not logged: it could name an account's file.
 */
export async function shareGames(env: Env, bytes: Uint8Array): Promise<void> {
  const stats = env.STATS;
  if (!stats) return;
  // A turn of the event loop first, so the answer is sent before the file is read: the read is CPU work, and the microtasks of this call would run before the runtime sends it.
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  let rows: Record<string, unknown>[];
  try {
    rows = await gameRows(bytes);
  } catch {
    return;
  }
  for (let at = 0; at < rows.length; at += MAX_BATCH) {
    try {
      await stats.ingest(rows.slice(at, at + MAX_BATCH));
    } catch {
      // The next batch is tried: a call that failed leaves the rest of the file's games to this call.
    }
  }
}
