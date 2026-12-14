// What the Profile reads from user.db: only the columns the fold reads (campaign/profile/profile.ts), the setup and play JSON only to hand them to the fold, which reads them once.
// The rows are cached on the run ids, the play facts written so far and the catalog version, so a new run, the facts a run gets after its first paint (data/run-facts.ts), an Undo that takes one back or a new catalog never
// returns a stale figure, and a second visit with the same runs does not read them again.
import { asc, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { CATALOG_VERSION } from "../../catalog/version";
import type { ProfileRun } from "../../campaign/profile/profile";
import { parseSeatCount } from "../../campaign/save";
import { flushRuns } from "../data/pending-runs";
import { runs } from "../data/user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type ProfileTotals = { games: number; wins: number; activeMs: number };
export const NO_TOTALS: ProfileTotals = { games: 0, wins: 0, activeMs: 0 };

/** The three figures History's Profile row words, in one aggregate query. */
export function readTotals<TRun>(user: UserDb<TRun>): ProfileTotals {
  flushRuns();
  const row = user
    .select({ games: sql<number>`count(*)`, wins: sql<number>`coalesce(sum(${runs.result} = 'won'), 0)`, activeMs: sql<number>`coalesce(sum(${runs.activeMs}), 0)` })
    .from(runs)
    .get();
  return row ? { games: Number(row.games), wins: Number(row.wins), activeMs: Number(row.activeMs) } : NO_TOTALS;
}

function readRows<TRun>(user: UserDb<TRun>): ProfileRun[] {
  return user
    .select({
      id: runs.id,
      scenarioId: runs.scenarioId,
      result: runs.result,
      seatCount: runs.seatCount,
      heroes: runs.heroes,
      rounds: runs.rounds,
      score: runs.score,
      startedAt: runs.startedAt,
      endedAt: runs.endedAt,
      activeMs: runs.activeMs,
      lossCause: runs.lossCause,
      threats: runs.threats,
      setup: runs.setup,
      play: runs.play,
    })
    .from(runs)
    .orderBy(asc(sql`rowid`))
    .all()
    .map((row) => ({ ...row, seatCount: parseSeatCount(row.seatCount) }));
}

let cached: { key: string; rows: ProfileRun[] } | null = null;

/**
 * The narrow rows the fold reads, cached on the run ids, the play facts written (how many runs have them and their total size, which a fact set written to a run changes) and the catalog version. The fold itself runs on them each time, since the
 * spheres it reads come from the catalog and the fan-made packs the player has installed.
 */
export function readProfileRuns<TRun>(user: UserDb<TRun>): ProfileRun[] {
  flushRuns();
  const ids = user.select({ id: runs.id }).from(runs).orderBy(asc(sql`rowid`)).all();
  const play = user.select({ held: sql<number>`count(${runs.play})`, size: sql<number>`coalesce(sum(length(${runs.play})), 0)` }).from(runs).get();
  const key = `${CATALOG_VERSION}:${play?.held ?? 0}:${play?.size ?? 0}:${ids.map((row) => row.id).join("\n")}`;
  if (cached?.key === key) return cached.rows;
  const rows = readRows(user);
  cached = { key, rows };
  return rows;
}
