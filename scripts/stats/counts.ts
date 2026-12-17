// `pnpm stats counts --target test|production`: the number of devices that sent the count signal, for the last days, weeks and months, by kind of app (docs/architecture.md, Statistics).
// It reads the stats database with the owner's Wrangler login (CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, or `wrangler login`), as `pnpm stats deploy` does. `/totals` gives a part of them (`devices`, stats/totals-devices.ts): no weeks and no versions, the kinds of app only for ever, and the last days only.
import { spawnSync } from "node:child_process";
import path from "node:path";

import { flagValue } from "../args.ts";
import { pnpmCommand } from "../desktop/shell.ts";
import { runScript, type Log } from "../log.ts";
import { wranglerCommand } from "../webapp/wrangler.ts";
import { countsArgs, countsTable } from "./config.ts";

const STATS = path.resolve(import.meta.dirname, "..", "..", "stats");

function main(_log: Log): void {
  const target = flagValue(process.argv.slice(2), "--target") ?? "production";
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const pnpm = pnpmCommand(wranglerCommand(countsArgs(target)));
  const run = spawnSync(pnpm.command, pnpm.args, { cwd: STATS, shell: pnpm.shell, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
  if (run.status !== 0) throw new Error("wrangler could not read the counters");
  process.stdout.write(`${countsTable(run.stdout)}\n`);
}

await runScript("stats:counts", main);
