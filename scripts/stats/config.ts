// What `pnpm stats deploy` and `pnpm stats counts` read from `stats/wrangler.toml` and the Wrangler commands they run. Pure, so config.test.ts runs it. The placeholder, copy and migration rules are the account
// server's (scripts/accounts/config.ts): the two Workers keep their files in the same shape, with a `DB` binding, a `migrations` folder and a production environment.
import type { Target } from "../webapp/wrangler.ts";

export { copiedFromTest, migrateArgs, productionHost, unfilled } from "../accounts/config.ts";

/** What a stats server that is up answers to `GET /totals`: the document, or 503 `not_ready` before the daily job's first run. Any other answer (Cloudflare's 404 or 522 for a name with no Worker) means it is not up. */
export const answersAsServer = (status: number): boolean => status === 200 || status === 503;

/** The query `pnpm stats counts` runs: the signal's counters by period, slot and kind of app, summed over versions. */
export const COUNTS_SQL = "SELECT period, slot, app, SUM(n) AS n FROM signals GROUP BY period, slot, app ORDER BY period, slot DESC, app";

/** The arguments after `wrangler` that run `COUNTS_SQL` on the target's database. */
export const countsArgs = (target: Target): string[] => ["d1", "execute", "DB", "--remote", ...(target === "production" ? ["--env", "production"] : []), "--command", COUNTS_SQL, "--json"];

/** How many slots of each period the table lists, newest first. */
const SHOWN = { day: 14, week: 8, month: 12, ever: 1 } as const;
const PERIODS = ["day", "week", "month", "ever"] as const;

interface CountRow {
  period: string;
  slot: string;
  app: string;
  n: number;
}

/** The counters as text: for each period its newest slots, each with the devices that sent a first and their kind of app. Wrangler's `--json` answer is a list of `{ results }`. */
export function countsTable(wranglerJson: string): string {
  const parsed: unknown = JSON.parse(wranglerJson.slice(wranglerJson.indexOf("[")));
  const rows: CountRow[] = [];
  for (const part of Array.isArray(parsed) ? parsed : []) {
    const results = typeof part === "object" && part !== null && "results" in part && Array.isArray(part.results) ? (part.results as unknown[]) : [];
    for (const row of results) if (typeof row === "object" && row !== null) rows.push(row as CountRow);
  }
  const lines: string[] = [];
  for (const period of PERIODS) {
    const slots = new Map<string, CountRow[]>();
    for (const row of rows.filter((one) => one.period === period)) slots.set(row.slot, [...(slots.get(row.slot) ?? []), row]);
    lines.push(`${period}${period === "ever" ? "" : "s"}`);
    for (const [slot, parts] of [...slots].sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, SHOWN[period])) {
      lines.push(`  ${slot}  ${parts.reduce((sum, one) => sum + Number(one.n), 0)}  (${parts.map((one) => `${one.app} ${one.n}`).join(", ")})`);
    }
    if (slots.size === 0) lines.push("  none");
  }
  return lines.join("\n");
}
