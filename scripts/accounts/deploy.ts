// `pnpm accounts deploy --target test|production [--dry-run]`: puts the account server on Cloudflare (docs/development.md, The account server on Cloudflare).
//   1. It refuses a real deploy while `accounts/wrangler.toml` still holds a placeholder for the target (the database id, the OAuth app ids): the user fills them in first.
//   2. It applies the migrations to the target's D1 database (Wrangler keeps the list of those applied).
//   3. While the target's stats Worker holds placeholder ids (stats/wrangler.toml), the deploy reads a copy of the configuration without the `STATS` service binding, since a binding to a Worker that does not exist fails.
//   4. `wrangler deploy` uploads the Worker. The test target is the default environment, a `workers.dev` name with its own database and bucket; production is `--env production`,
//      `account.ringsplayer.app`.
// `--dry-run` runs Wrangler's own dry run (it builds the Worker and checks `wrangler.toml`) and applies and deploys nothing. The secrets are not set here: `wrangler secret put` does that
// (docs/development.md). Wrangler reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID from the environment (the release workflow gives it the account server's own token, docs/releasing.md, Account server).
//   5. After a real production deploy it checks that the Worker holds its three secrets and that the host answers `GET /session` with 401, and fails otherwise. A production target never takes an id the test target uses. `--skip-unfilled` is the release workflow's flag: a placeholder then skips the deploy with a notice instead of failing, so a release still works before the owner has made the resources.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { flagValue } from "../args.ts";
import { pnpmCommand } from "../desktop/shell.ts";
import { runScript, type Log } from "../log.ts";
import { deployArgs, wranglerCommand } from "../webapp/wrangler.ts";
import { answersAsServer, copiedFromTest, migrateArgs, missingSecrets, productionHost, unfilled, withoutStatsBinding } from "./config.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const ACCOUNTS = path.join(ROOT, "accounts");
/** The configuration a deploy reads while the target's stats Worker is not deployed: `wrangler.toml` without the `STATS` binding (gitignored). */
const NO_STATS_CONFIG = "wrangler.deploy.toml";

function wrangler(args: readonly string[], env: NodeJS.ProcessEnv): number | null {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: ACCOUNTS, shell: pnpm.shell, stdio: ["ignore", "inherit", "inherit"], env }).status;
}

/** The names of the Worker's secrets, from Wrangler, or null when it could not list them. */
function listSecrets(env: NodeJS.ProcessEnv): string | null {
  const pnpm = pnpmCommand(wranglerCommand(["secret", "list", "--format", "json", "--env", "production"]));
  const run = spawnSync(pnpm.command, pnpm.args, { cwd: ACCOUNTS, shell: pnpm.shell, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env });
  return run.status === 0 ? run.stdout.slice(run.stdout.indexOf("[")) : null;
}

/** After a production deploy: the Worker has its three secrets and the host answers as the account server, asked a few times since a first custom domain takes a while to start. */
async function checkProduction(toml: string, env: NodeJS.ProcessEnv, log: Log): Promise<void> {
  const listed = listSecrets(env);
  if (listed === null) throw new Error("wrangler could not list the Worker's secrets");
  const absent = missingSecrets(listed);
  if (absent.length > 0) throw new Error(`the production Worker lacks the secrets ${absent.join(", ")} (wrangler secret put <name> --env production; docs/development.md, The account server on Cloudflare)`);
  const host = productionHost(toml);
  if (!host) throw new Error("accounts/wrangler.toml names no production host");
  let status = 0;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    status = await fetch(`https://${host}/session`, { signal: AbortSignal.timeout(20_000) }).then((answer) => answer.status, () => 0);
    if (answersAsServer(status)) return log.notice(`https://${host}/session answers 401 with no token: the server is up`);
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
  throw new Error(`https://${host}/session answered ${status || "nothing"} after the deploy, not 401: the account server is not up`);
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const skipUnfilled = args.includes("--skip-unfilled");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  if (!dryRun && (!env["CLOUDFLARE_API_TOKEN"] || !env["CLOUDFLARE_ACCOUNT_ID"])) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set");

  const toml = readFileSync(path.join(ACCOUNTS, "wrangler.toml"), "utf8");
  // Production never takes a test id, whatever else the file holds (a copied test database would serve the test data to every player).
  const copied = target === "production" ? copiedFromTest(toml) : [];
  if (copied.length > 0) {
    const message = `accounts/wrangler.toml: ${copied.join("; ")}. Production has its own database, bucket and OAuth apps (docs/development.md, The account server on Cloudflare)`;
    if (!dryRun) throw new Error(message);
    log.warn(message);
  }
  const missing = unfilled(toml, target);
  if (missing.length > 0) {
    const message = `accounts/wrangler.toml still holds a placeholder for the ${target} target: ${missing.join(", ")} (docs/development.md, The account server on Cloudflare)`;
    if (skipUnfilled && !dryRun) {
      log.notice(`The account server was not deployed. ${message}`);
      // A workflow annotation, so the run's page shows the skip.
      if (process.env["GITHUB_ACTIONS"] === "true") process.stdout.write(`::notice::The account server was not deployed to the ${target} target: ${missing.join(", ")} still hold a placeholder in accounts/wrangler.toml (docs/releasing.md, Account server)\n`);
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
  // A binding to a Worker that does not exist fails the deploy: while the stats Worker's ids are placeholders (it is not deployed, docs/releasing.md, Account server) the Worker deploys without `STATS` and reads no games.
  const statsPlaceholders = unfilled(readFileSync(path.join(ROOT, "stats", "wrangler.toml"), "utf8"), target);
  const config = statsPlaceholders.length > 0 ? NO_STATS_CONFIG : undefined;
  if (config) {
    log.notice(`The ${target} stats Worker's ids are placeholders: deploying with no STATS binding`);
    writeFileSync(path.join(ACCOUNTS, config), withoutStatsBinding(toml, target));
  }
  try {
    log.notice(`wrangler ${deployArgs(target, dryRun, config).join(" ")}`);
    if (wrangler(deployArgs(target, dryRun, config), env) !== 0) throw new Error("wrangler deploy failed");
  } finally {
    if (config) rmSync(path.join(ACCOUNTS, config), { force: true });
  }
  log.notice(dryRun ? `dry run of the ${target} target passed` : `deployed the ${target} target`);
  if (!dryRun && target === "production") await checkProduction(toml, env, log);
}

await runScript("accounts:deploy", main);
