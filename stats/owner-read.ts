// The read behind the owner's statistics page (owner-types.ts): the signal's counters by kind of app and version, the games by day with no floor, and the totals document. The account server calls it
// through `Ingest.ownerStats` after it checks the owner's Discord sign-in; no route of this Worker reaches it. The conditions are fixed text; the first day and week listed are bound.
import type { D1Db } from "./env.ts";
import { DAY_MS, dayOf, weekOf } from "./period.ts";
import { readTotals } from "./store.ts";
import type { OwnerCounter, OwnerDay, OwnerStats } from "./owner-types.ts";
import type { Totals } from "./totals-types.ts";

/** The days and weeks of counters and games the page lists. */
export const OWNER_DAYS = 60;
export const OWNER_WEEKS = 16;

export async function ownerStats(db: D1Db, now: number): Promise<OwnerStats> {
  const sinceDay = dayOf(now - OWNER_DAYS * DAY_MS);
  const sinceWeek = weekOf(now - OWNER_WEEKS * 7 * DAY_MS);
  const counters = await db
    .prepare(
      "SELECT period, slot, app, version, n FROM signals WHERE (period = 'day' AND slot >= ?) OR (period = 'week' AND slot >= ?) OR period IN ('month', 'ever') ORDER BY CASE period WHEN 'day' THEN 0 WHEN 'week' THEN 1 WHEN 'month' THEN 2 ELSE 3 END, slot DESC, app, version",
    )
    .bind(sinceDay, sinceWeek)
    .all<OwnerCounter>();
  const days = await db
    .prepare("SELECT day, COUNT(*) AS games, SUM(result = 'won') AS wins, SUM(verified) AS verified FROM games WHERE day >= ? GROUP BY day ORDER BY day DESC")
    .bind(sinceDay)
    .all<OwnerDay>();
  const held = await readTotals(db);
  return {
    readAt: now,
    counters: counters.results.map((row) => ({ period: row.period, slot: String(row.slot), app: String(row.app), version: String(row.version), n: Number(row.n) })),
    days: days.results.map((row) => ({ day: String(row.day), games: Number(row.games), wins: Number(row.wins ?? 0), verified: Number(row.verified ?? 0) })),
    totals: held ? (JSON.parse(held.body) as Totals) : null,
  };
}
