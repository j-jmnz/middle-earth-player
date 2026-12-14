// The queue of games a signed-out player's device reports (docs/architecture.md, Statistics; src/screens/stats/queue.ts sends them): the table `run_reports` of user.db, one row for each run whose report waits
// (`acceptedAt` null) or was accepted (the time). This file is the data side and holds no network and no rule about who may report: the stats module tells it with `wantReports` whether a run written now
// is queued (reports on, signed out, the server live), so the run's writer imports nothing from the stats module. A run that was back-filled has no setup and gives no row, so it is never queued.
import { and, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { feats, runReports, runs } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

let wanted = false;

/** Whether a run written now is queued. The stats module sets it from the device's record and the sign-in; it is false until then, so nothing is queued before the module has looked. */
export function wantReports(on: boolean): void {
  wanted = on;
}

/** Queues the report of a run that was just written, when reports are wanted. A run already queued or accepted is left as it is. */
export function queueRunReport<TRun>(user: UserDb<TRun>, runId: string, backfilled: boolean): void {
  if (!wanted || backfilled) return;
  user.insert(runReports).values({ runId, acceptedAt: null }).onConflictDoNothing().run();
}

/** Queues the report of every finished game the device holds that has no row yet (back-filled runs and runs with no setup excluded): the games a player shares when they turn reports on. Returns how many were queued. */
export function queueHeldRuns<TRun>(user: UserDb<TRun>): number {
  const held = user.select({ id: runs.id }).from(runs).where(and(eq(runs.backfilled, false), sql`${runs.setup} is not null`)).all();
  const known = new Set(user.select({ id: runReports.runId }).from(runReports).all().map((row) => row.id));
  const fresh = held.filter((run) => !known.has(run.id));
  for (const run of fresh) user.insert(runReports).values({ runId: run.id, acceptedAt: null }).onConflictDoNothing().run();
  return fresh.length;
}

/** The runs whose report waits, oldest first. */
export function waitingRuns<TRun>(user: UserDb<TRun>): string[] {
  return user.select({ id: runReports.runId }).from(runReports).where(isNull(runReports.acceptedAt)).orderBy(sql`rowid`).all().map((row) => row.id);
}

/** The columns of the runs a report is built from, and the earned feats' ids and runs, for these run ids. */
export function reportSources<TRun>(user: UserDb<TRun>, ids: readonly string[]) {
  if (ids.length === 0) return { runs: [], feats: [] };
  return {
    runs: user
      .select({
        id: runs.id,
        reportKey: runs.reportKey,
        kind: runs.kind,
        scenarioId: runs.scenarioId,
        result: runs.result,
        lossCause: runs.lossCause,
        heroes: runs.heroes,
        rounds: runs.rounds,
        threats: runs.threats,
        score: runs.score,
        endedAt: runs.endedAt,
        activeMs: runs.activeMs,
        engineVersion: runs.engineVersion,
        backfilled: runs.backfilled,
        setup: runs.setup,
        play: runs.play,
      })
      .from(runs)
      .where(inArray(runs.id, [...ids]))
      .all(),
    feats: user.select({ id: feats.id, runId: feats.runId }).from(feats).where(inArray(feats.runId, [...ids])).all(),
  };
}

/** Marks these runs' reports accepted at `at`. */
export function markAccepted<TRun>(user: UserDb<TRun>, ids: readonly string[], at: number): void {
  if (ids.length > 0) user.update(runReports).set({ acceptedAt: at }).where(inArray(runReports.runId, [...ids])).run();
}

/** Removes these rows: runs that give no row, or whose rows the server refuses, are not asked again. */
export function dropReports<TRun>(user: UserDb<TRun>, ids: readonly string[]): void {
  if (ids.length > 0) user.delete(runReports).where(inArray(runReports.runId, [...ids])).run();
}

/** Drops every waiting report (reports turned off, or a player signed in): the accepted rows stay, so turning reports on again sends no game twice. */
export function dropWaiting<TRun>(user: UserDb<TRun>): void {
  user.delete(runReports).where(isNull(runReports.acceptedAt)).run();
}

/** Drops the waiting report of one run (an Undo took the run back). An accepted one stays: the server holds that game and cannot give it back, and the game that finishes again is not sent twice. */
export function dropRunReport<TRun>(user: UserDb<TRun>, runId: string): void {
  user.delete(runReports).where(and(eq(runReports.runId, runId), isNull(runReports.acceptedAt))).run();
}

/** Drops the rows of runs the device no longer holds (a restore replaced them). */
export function dropOrphans<TRun>(user: UserDb<TRun>): void {
  const held = user.select({ id: runs.id }).from(runs).all().map((row) => row.id);
  if (held.length === 0) user.delete(runReports).run();
  else user.delete(runReports).where(notInArray(runReports.runId, held)).run();
}
