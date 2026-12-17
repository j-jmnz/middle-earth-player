// The device counts of the totals document (docs/architecture.md, Statistics): the counters `POST /signal` adds to, summed over the kinds of app and versions. A counter names no device, so no floor applies: a count
// of devices points to no player, game, hero or quest. The conditions are fixed text; the one value, the first day listed, is bound.
import type { D1Db } from "./env.ts";
import { DEVICE_DAYS } from "./limits.ts";
import { dayOf } from "./period.ts";
import type { Devices } from "./totals-types.ts";

type Row = Record<string, string | number | null>;

const DAY = 86_400_000;

/** The device counts for a job run at `now`: every month, and the last DEVICE_DAYS whole days (today's count is not complete). */
export async function devicesOf(db: D1Db, now: number): Promise<Devices> {
  const all = async (sql: string, ...values: string[]): Promise<Row[]> => (await db.prepare(sql).bind(...values).all<Row>()).results;
  const today = dayOf(now);
  const since = dayOf(now - DEVICE_DAYS * DAY);
  const clients = await all("SELECT app AS client, SUM(n) AS n FROM signals WHERE period = 'ever' GROUP BY 1 ORDER BY 1");
  const months = await all("SELECT slot AS month, SUM(n) AS n FROM signals WHERE period = 'month' GROUP BY 1 ORDER BY 1");
  const days = await all("SELECT slot AS day, SUM(n) AS n FROM signals WHERE period = 'day' AND slot >= ? AND slot < ? GROUP BY 1 ORDER BY 1", since, today);
  const byClient = clients.map((row) => ({ client: String(row["client"]), ever: Number(row["n"]) }));
  return {
    ever: byClient.reduce((sum, one) => sum + one.ever, 0),
    byClient,
    byMonth: months.map((row) => ({ month: String(row["month"]), devices: Number(row["n"]) })),
    byDay: days.map((row) => ({ day: String(row["day"]), devices: Number(row["n"]) })),
  };
}
