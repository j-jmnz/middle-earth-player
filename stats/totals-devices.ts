// The device counts of the totals document (docs/architecture.md, Statistics): the counters `POST /signal` adds to, summed over the versions, in all and by kind of app. A counter names no device, so no floor applies: a count
// of devices points to no player, game, hero or quest. The conditions are fixed text; the one value, the first day listed, is bound.
import type { D1Db } from "./env.ts";
import { DEVICE_DAYS } from "./limits.ts";
import { DAY_MS, dayOf } from "./period.ts";
import type { ClientCount, Devices } from "./totals-types.ts";

type Row = Record<string, string | number | null>;

/** The rows of one period, one per slot and kind of app, as a list by slot: each with its devices in all and by kind of app (sorted by kind). */
function bySlot(rows: readonly Row[]): { slot: string; devices: number; byClient: ClientCount[] }[] {
  const slots = new Map<string, ClientCount[]>();
  for (const row of rows) slots.set(String(row["slot"]), [...(slots.get(String(row["slot"])) ?? []), { client: String(row["client"]), devices: Number(row["n"]) }]);
  return [...slots].map(([slot, byClient]) => ({ slot, devices: byClient.reduce((sum, one) => sum + one.devices, 0), byClient }));
}

/** The device counts for a job run at `now`: every month, and the last DEVICE_DAYS whole days (today's count is not complete). */
export async function devicesOf(db: D1Db, now: number): Promise<Devices> {
  const all = async (sql: string, ...values: string[]): Promise<Row[]> => (await db.prepare(sql).bind(...values).all<Row>()).results;
  const today = dayOf(now);
  const since = dayOf(now - DEVICE_DAYS * DAY_MS);
  const clients = await all("SELECT app AS client, SUM(n) AS n FROM signals WHERE period = 'ever' GROUP BY 1 ORDER BY 1");
  const months = await all("SELECT slot, app AS client, SUM(n) AS n FROM signals WHERE period = 'month' GROUP BY 1, 2 ORDER BY 1, 2");
  const days = await all("SELECT slot, app AS client, SUM(n) AS n FROM signals WHERE period = 'day' AND slot >= ? AND slot < ? GROUP BY 1, 2 ORDER BY 1, 2", since, today);
  const byClient = clients.map((row) => ({ client: String(row["client"]), ever: Number(row["n"]) }));
  return {
    ever: byClient.reduce((sum, one) => sum + one.ever, 0),
    byClient,
    byMonth: bySlot(months).map(({ slot, ...count }) => ({ month: slot, ...count })),
    byDay: bySlot(days).map(({ slot, ...count }) => ({ day: slot, ...count })),
  };
}
