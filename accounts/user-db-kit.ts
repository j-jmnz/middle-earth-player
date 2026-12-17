// A `user.db` as the app writes it, for the tests that read an online save (save-games.test.ts, sqlite-read.test.ts): the app's own migrations (`drizzle/`) run on a real SQLite, rows go in by the column names
// the schema gives, and the file is serialised as a backup is. Not part of the Worker.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

import Database from "better-sqlite3";

const DRIZZLE = path.join(import.meta.dirname, "..", "drizzle");
const JOURNAL = JSON.parse(readFileSync(path.join(DRIZZLE, "meta", "_journal.json"), "utf8")) as { entries: { tag: string }[] };

/** The app's migrations in order, as statements. `upTo` stops after the migration with that tag (a save from an older app). */
export function migrationSql(upTo?: string): string[] {
  const out: string[] = [];
  for (const { tag } of JOURNAL.entries) {
    out.push(...readFileSync(path.join(DRIZZLE, `${tag}.sql`), "utf8").split("--> statement-breakpoint"));
    if (tag === upTo) break;
  }
  return out;
}

/** A run as the app writes it (src/campaign/runs.ts); the JSON columns are values, written as JSON text as drizzle's json mode writes them. */
/** The report key a test run gets when it names none: 32 hex characters made from its id, so a test can say which key a run has. */
export const reportKeyOf = (id: string): string => createHash("sha256").update(`report-key:${id}`).digest("hex").slice(0, 32);

export interface RunInput {
  id: string;
  /** The run's random report key; the default is `reportKeyOf(id)`, and null leaves it empty (a run an older app wrote). */
  reportKey?: string | null;
  kind?: "campaign" | "standalone";
  refId?: string;
  campaignId?: string | null;
  box?: string;
  scenarioId: string;
  result?: "won" | "lost";
  lossCause?: string | null;
  seatCount?: number;
  heroes: string[][];
  rounds?: number | null;
  threats?: number[] | null;
  victoryPoints?: number | null;
  score?: number | null;
  reward?: string[] | null;
  startedAt?: number | null;
  endedAt?: number | null;
  activeMs?: number | null;
  engineVersion?: number | null;
  backfilled?: boolean;
  setup?: unknown;
  play?: unknown;
}

export interface UserDbInput {
  runs?: RunInput[];
  /** `feats` rows: a feat's id (or `printed:<id>`) and the run that earned it. */
  feats?: { id: string; runId: string | null; earnedAt?: number }[];
  /** Page size of the file (a power of two from 512 to 65536). */
  pageSize?: number;
  /** The migration to stop after: a save from an older app. */
  upTo?: string;
  /** Other tables' rows the reader must never touch: a deck, a save, a setting. */
  others?: boolean;
}

const text = (value: unknown): string | null => (value === undefined || value === null ? null : JSON.stringify(value));

/** The bytes of a `user.db` holding `input`. */
export function buildUserDb(input: UserDbInput = {}): Uint8Array {
  const db = new Database(":memory:");
  if (input.pageSize) db.pragma(`page_size = ${input.pageSize}`);
  for (const statement of migrationSql(input.upTo)) if (statement.trim()) db.exec(statement);
  const hasPlay = db.prepare("SELECT 1 FROM pragma_table_info('runs') WHERE name = 'play'").get() !== undefined;
  const hasKey = db.prepare("SELECT 1 FROM pragma_table_info('runs') WHERE name = 'report_key'").get() !== undefined;
  const insertRun = db.prepare(
    hasPlay
      ? `INSERT INTO runs (id, kind, ref_id, campaign_id, box, scenario_id, result, loss_cause, seat_count, heroes, rounds, threats, victory_points, score, reward, started_at, ended_at, active_ms, engine_version, backfilled, setup, play${hasKey ? ", report_key" : ""})
         VALUES (@id, @kind, @refId, @campaignId, @box, @scenarioId, @result, @lossCause, @seatCount, @heroes, @rounds, @threats, @victoryPoints, @score, @reward, @startedAt, @endedAt, @activeMs, @engineVersion, @backfilled, @setup, @play${hasKey ? ", @reportKey" : ""})`
      : `INSERT INTO runs (id, kind, ref_id, campaign_id, box, scenario_id, result, loss_cause, seat_count, heroes, rounds, threats, victory_points, score, reward, started_at, ended_at, active_ms, engine_version, backfilled)
         VALUES (@id, @kind, @refId, @campaignId, @box, @scenarioId, @result, @lossCause, @seatCount, @heroes, @rounds, @threats, @victoryPoints, @score, @reward, @startedAt, @endedAt, @activeMs, @engineVersion, @backfilled)`,
  );
  for (const run of input.runs ?? []) {
    insertRun.run({
      id: run.id,
      kind: run.kind ?? "standalone",
      refId: run.refId ?? "save-id-of-the-player",
      campaignId: run.campaignId === undefined ? "campaign-id-of-the-player" : run.campaignId,
      box: run.box ?? "core",
      scenarioId: run.scenarioId,
      result: run.result ?? "won",
      lossCause: run.lossCause ?? null,
      seatCount: run.seatCount ?? run.heroes.length,
      heroes: JSON.stringify(run.heroes),
      rounds: run.rounds === undefined ? 7 : run.rounds,
      threats: text(run.threats === undefined ? run.heroes.map(() => 38) : run.threats),
      victoryPoints: run.victoryPoints ?? null,
      score: run.score === undefined ? 120 : run.score,
      reward: text(run.reward),
      startedAt: run.startedAt ?? null,
      endedAt: run.endedAt === undefined ? Date.UTC(2026, 10, 3, 21, 30) : run.endedAt,
      activeMs: run.activeMs === undefined ? 47 * 60_000 : run.activeMs,
      engineVersion: run.engineVersion === undefined ? 3 : run.engineVersion,
      backfilled: run.backfilled ? 1 : 0,
      ...(hasPlay ? { setup: text(run.setup), play: text(run.play) } : {}),
      ...(hasKey ? { reportKey: run.reportKey === undefined ? reportKeyOf(run.id) : run.reportKey } : {}),
    });
  }
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'feats'").get() !== undefined) {
    const insertFeat = db.prepare("INSERT INTO feats (id, earned_at, run_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING");
    for (const feat of input.feats ?? []) insertFeat.run(feat.id, feat.earnedAt ?? 1_700_000_000_000, feat.runId);
  }
  if (input.others) {
    db.prepare("INSERT INTO settings (key, value) VALUES ('private', ?)").run(JSON.stringify("a note the reader must never read"));
  }
  const bytes = db.serialize();
  db.close();
  return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
