// Sending the finished games of a signed-out player who shares them (docs/architecture.md, Statistics): the waiting reports are the rows of `run_reports` (data/run-reports.ts); a flush builds their rows, sends them in
// batches and marks the runs the server took (a run that gives no row, or whose row the server refuses, is marked dropped and kept, so the next launch does not queue it again). It runs when the app leaves the foreground and when it opens, at most once in `REPORT_INTERVAL_MS`. A signed-in device sends none and drops its waiting rows (its online
// save carries the games), and so does a device whose switch is off. A failed request leaves the rows waiting; nothing is shown, and no tap waits for any of it.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { MAX_BATCH } from "../../../stats/limits.ts";
import type { Sha256 } from "../../../stats/run-hash.ts";
import { dropOrphans, dropWaiting, markAccepted, markDropped, reportSources, waitingRuns } from "../data/run-reports";
import { postReport, type SendResult } from "./api";
import { buildReports } from "./rows";
import type { StatsRecord } from "./record";
import { REPORT_INTERVAL_MS } from "./timing";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** What a flush did, for the tests; the app reads none of it. */
export type FlushOutcome = "off" | "signed-in" | "empty" | "sent" | "failed";

export type FlushIo = {
  record(): StatsRecord;
  signedIn(): Promise<boolean>;
  now(): number;
  sha256?: Sha256;
  send?: (rows: readonly unknown[]) => Promise<SendResult>;
};

/** Whether a flush that last began at `last` (null: none yet) may begin at `now`. */
export const flushDue = (last: number | null, now: number): boolean => last === null || now - last >= REPORT_INTERVAL_MS;

/** One flush. Never throws. */
export async function flushReports<TRun>(user: UserDb<TRun>, io: FlushIo): Promise<FlushOutcome> {
  try {
    if (!io.record().reports) {
      dropWaiting(user);
      return "off";
    }
    if (await io.signedIn()) {
      dropWaiting(user);
      return "signed-in";
    }
    // A restore can drop runs the queue names; their rows are not asked about again.
    dropOrphans(user);
    const waiting = waitingRuns(user);
    if (waiting.length === 0) return "empty";
    const send = io.send ?? postReport;
    for (let at = 0; at < waiting.length; at += MAX_BATCH) {
      const ids = waiting.slice(at, at + MAX_BATCH);
      const now = io.now();
      const sources = reportSources(user, ids);
      const built = await buildReports(ids, sources.runs, sources.feats, now, io.sha256);
      markDropped(user, built.never, now);
      if (built.rows.length === 0) continue;
      const result = await send(built.rows.map((entry) => entry.row));
      // A batch the server refuses whole will never pass (a row the app's list lacks): its runs are not queued again.
      if (result === "failed") return "failed";
      if (result === "ok") markAccepted(user, built.rows.map((entry) => entry.runId), now);
      else markDropped(user, built.rows.map((entry) => entry.runId), now);
    }
    return "sent";
  } catch {
    return "failed";
  }
}
