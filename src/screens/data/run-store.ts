import { and, asc, eq, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { Weighed } from "../../campaign/profile/best-win";
import { readPlayFacts } from "../../campaign/run-facts/play-facts";
import { readRunSetup } from "../../campaign/run-facts/run-setup";
import { backfillRuns, type KnownGame, type KnownSave, type RunRecord } from "../../campaign/runs";
import { parseLog, parseSeatCount } from "../../campaign/save";
import { parseStandaloneLoadout, parseStandaloneResult } from "../../campaign/standalone";
import { forgetFeatNews } from "./feat-news";
import { flushRuns } from "./pending-runs";
import { newReportKey } from "./report-key";
import { notifyRunsChanged } from "./runs-changed";
import { releaseRunReport, takeReportKey } from "./run-reports";
import { feats, runs, saves, settings, standaloneGames } from "./user-schema";

// user.db `runs`: written when a scenario ends, read by History. The rules stay in src/campaign/runs.ts.
type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const BACKFILL_KEY = "runs-backfill";

/** The key of a new run's report, or null when the device has no secure random source (the run then gives no report, never a guessable one). */
function reportKeyOrNull(): string | null {
  try {
    return newReportKey();
  } catch {
    return null;
  }
}

/** Writes the run once, with a random report key made now, or the key an Undo kept for the same run id (the game that finishes again is the same report). A run is never rewritten: a second write with the same id changes nothing. */
export function writeRun<TRun>(user: UserDb<TRun>, run: RunRecord): void {
  user.insert(runs).values({ ...run, reportKey: takeReportKey(user, run.id) ?? reportKeyOrNull() }).onConflictDoNothing().run();
  notifyRunsChanged();
}

/** Takes a run back: an Undo that leaves the lost game the run was written for. A run that is not there is left alone. The feats whose row names the run go with it (a feat of no run stays). Its report row is released (run-reports.ts): the game that finishes again is queued again, under the same key. */
export function deleteRun<TRun>(user: UserDb<TRun>, id: string): void {
  user.transaction((tx) => {
    const key = tx.select({ key: runs.reportKey }).from(runs).where(eq(runs.id, id)).get()?.key ?? null;
    tx.delete(feats).where(eq(feats.runId, id)).run();
    tx.delete(runs).where(eq(runs.id, id)).run();
    releaseRunReport(tx, id, key);
  });
  forgetFeatNews(id);
  notifyRunsChanged();
}

/** Every run in the order it was written (the queued ones flushed first); History sorts and groups them (history/list.ts). */
export function listRuns<TRun>(user: UserDb<TRun>): RunRecord[] {
  // A run queued by a tap that has not been written yet (table-session.ts, recordUnclosedRun) is written first.
  flushRuns();
  return listRunRows(user);
}

/** The runs as written, oldest first, with no flush: the work that runs inside the queue reads them so (feat-store.ts). */
export function listRunRows<TRun>(user: UserDb<TRun>): RunRecord[] {
  return user
    .select()
    .from(runs)
    .orderBy(asc(sql`rowid`))
    .all()
    .map(runOfRow);
}

/** The won runs of one scenario, with what the best of them is picked by (campaign/profile/best-win.ts) and no more, as written: with no flush, so the Log can read them as it opens. */
export function wonRuns<TRun>(user: UserDb<TRun>, scenarioId: string): Weighed[] {
  return user
    .select({ scenarioId: runs.scenarioId, seatCount: runs.seatCount, result: runs.result, lossCause: runs.lossCause, score: runs.score, setup: runs.setup })
    .from(runs)
    .where(and(eq(runs.scenarioId, scenarioId), eq(runs.result, "won")))
    .all()
    .map((row) => ({ ...row, seatCount: parseSeatCount(row.seatCount), setup: readRunSetup(row.setup) }));
}

function runOfRow({ reportKey: _key, ...row }: typeof runs.$inferSelect): RunRecord {
  return { ...row, seatCount: parseSeatCount(row.seatCount), setup: readRunSetup(row.setup), play: readPlayFacts(row.play) };
}

/** One run by its id (the queued ones flushed first), or null: a reopened game's outcome reads its own. */
export function readRun<TRun>(user: UserDb<TRun>, id: string): RunRecord | null {
  flushRuns();
  const row = user.select().from(runs).where(eq(runs.id, id)).get();
  return row ? runOfRow(row) : null;
}

export function knownSaves<TRun>(user: UserDb<TRun>): KnownSave[] {
  return user
    .select()
    .from(saves)
    .orderBy(asc(sql`rowid`))
    .all()
    .flatMap((row) => {
      try {
        return [{ id: row.id, campaignId: row.campaignId, seatCount: parseSeatCount(row.seatCount), log: parseLog(row.log) }];
      } catch {
        // A log that does not read has nothing to back-fill; the playthrough reports it where it opens.
        return [];
      }
    });
}

function knownGames<TRun>(user: UserDb<TRun>): KnownGame[] {
  return user
    .select()
    .from(standaloneGames)
    .orderBy(asc(standaloneGames.createdAt))
    .all()
    .map((row) => ({
      id: row.id,
      campaignId: row.campaignId,
      scenarioId: row.scenarioId,
      seatCount: parseSeatCount(row.seatCount),
      seats: parseStandaloneLoadout(row.loadout)?.seats.map((seat) => seat.heroes) ?? [],
      result: parseStandaloneResult(row.result),
      createdAt: row.createdAt,
    }));
}

/**
 * Writes the runs the store already knows, once (a `settings` mark records it): each won scenario on every save's log and each
 * standalone game with a result, archived ones included. A run already written for the same win is left alone. Returns how
 * many rows it wrote. It runs when the databases open, after the migration that made the table.
 */
export function backfillRunTable<TRun>(user: UserDb<TRun>, boxOf: (scenarioId: string) => string | null): number {
  if (user.select({ key: settings.key }).from(settings).where(eq(settings.key, BACKFILL_KEY)).get()) return 0;
  const before = user.select({ id: runs.id }).from(runs).all().length;
  // The ids are fixed, so a row already there is left alone (writeRun); the rows and the mark go in together.
  user.transaction((tx) => {
    for (const run of backfillRuns(knownSaves(tx), knownGames(tx), boxOf)) writeRun(tx, run);
    tx.insert(settings).values({ key: BACKFILL_KEY, value: true }).onConflictDoNothing().run();
  });
  return user.select({ id: runs.id }).from(runs).all().length - before;
}
