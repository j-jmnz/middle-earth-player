// `pnpm stats deploy --target test|production [--dry-run]`: puts the stats server on Cloudflare (docs/development.md, The stats server on Cloudflare), the way `pnpm accounts deploy` puts the account server there.
//   1. It refuses a real deploy while `stats/wrangler.toml` still holds a placeholder for the target (the database id): the user fills it in first. `--skip-unfilled` is the release workflow's flag: a placeholder then
//      skips the deploy with a notice instead of failing. A production target never takes an id the test target uses.
//   2. It applies the migrations to the target's D1 database (Wrangler keeps the list of those applied).
//   3. `wrangler deploy` uploads the Worker. The test target is the default environment, a `workers.dev` name with its own database; production is `--env production`, `stats.ringsplayer.app`.
// `--dry-run` runs Wrangler's own dry run and applies and deploys nothing. Wrangler reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID from the environment. After a real production deploy it checks the host answers as the server.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { flagValue } from "../args.ts";
import { pnpmCommand } from "../desktop/shell.ts";
import { runScript, type Log } from "../log.ts";
import { deployArgs, wranglerCommand } from "../webapp/wrangler.ts";
import { answersAsServer, copiedFromTest, migrateArgs, productionHost, unfilled } from "./config.ts";

const STATS = path.resolve(import.meta.dirname, "..", "..", "stats");

function wrangler(args: readonly string[], env: NodeJS.ProcessEnv): number | null {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: STATS, shell: pnpm.shell, stdio: ["ignore", "inherit", "inherit"], env }).status;
}

/** After a production deploy: the host answers `GET /totals` as the stats server, asked a few times since a first custom domain takes a while to start. */
async function checkProduction(toml: string, log: Log): Promise<void> {
  const host = productionHost(toml);
  if (!host) throw new Error("stats/wrangler.toml names no production host");
  let status = 0;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    status = await fetch(`https://${host}/totals`, { signal: AbortSignal.timeout(20_000) }).then((answer) => answer.status, () => 0);
    if (answersAsServer(status)) return log.notice(`https://${host}/totals answers ${status}: the server is up`);
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
  throw new Error(`https://${host}/totals answered ${status || "nothing"} after the deploy: the stats server is not up`);
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const skipUnfilled = args.includes("--skip-unfilled");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  if (!dryRun && (!env["CLOUDFLARE_API_TOKEN"] || !env["CLOUDFLARE_ACCOUNT_ID"])) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set");

  const toml = readFileSync(path.join(STATS, "wrangler.toml"), "utf8");
  const copied = target === "production" ? copiedFromTest(toml) : [];
  if (copied.length > 0) {
    const message = `stats/wrangler.toml: ${copied.join("; ")}. Production has its own database (docs/development.md, The stats server on Cloudflare)`;
    if (!dryRun) throw new Error(message);
    log.warn(message);
  }
  const missing = unfilled(toml, target);
  if (missing.length > 0) {
    const message = `stats/wrangler.toml still holds a placeholder for the ${target} target: ${missing.join(", ")} (docs/development.md, The stats server on Cloudflare)`;
    if (skipUnfilled && !dryRun) {
      log.notice(`The stats server was not deployed. ${message}`);
      if (process.env["GITHUB_ACTIONS"] === "true") process.stdout.write(`::notice::The stats server was not deployed to the ${target} target: ${missing.join(", ")} still hold a placeholder in stats/wrangler.toml\n`);
      return;
    }
    if (!dryRun) throw new Error(message);
    log.warn(message);
  }
  if (dryRun) log.notice(`dry run: would apply the migrations with wrangler ${migrateArgs(target).join(" ")}`);
  else {
    log.notice(`wrangler ${migrateArgs(target).join(" ")}`);
    if (wrangler(migrateArgs(target), env) !== 0) throw new Error("wrangler could not apply the migrations");
  }
  log.notice(`wrangler ${deployArgs(target, dryRun).join(" ")}`);
  if (wrangler(deployArgs(target, dryRun), env) !== 0) throw new Error("wrangler deploy failed");
  log.notice(dryRun ? `dry run of the ${target} target passed` : `deployed the ${target} target`);
  if (!dryRun && target === "production") await checkProduction(toml, log);
}

await runScript("stats:deploy", main);
