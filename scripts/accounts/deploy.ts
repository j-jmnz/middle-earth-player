// `pnpm accounts deploy --target test|production [--dry-run]`: puts the account server on Cloudflare (docs/development.md, The account server on Cloudflare).
//   1. It refuses a real deploy while `accounts/wrangler.toml` still holds a placeholder for the target (the database id, the OAuth app ids): the user fills them in first.
//   2. It applies the migrations to the target's D1 database (Wrangler keeps the list of those applied).
//   3. `wrangler deploy` uploads the Worker. The test target is the default environment, a `workers.dev` name with its own database and bucket; production is `--env production`,
//      `account.ringsplayer.app`.
// `--dry-run` runs Wrangler's own dry run (it builds the Worker and checks `wrangler.toml`) and applies and deploys nothing. The secrets are not set here: `wrangler secret put` does that
// (docs/development.md). Wrangler reads CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID from the environment. `--skip-unfilled` is the release workflow's flag: a placeholder then skips the deploy with a notice instead of failing, so a release still works before the owner has made the resources.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { flagValue } from "../args.ts";
import { pnpmCommand } from "../desktop/shell.ts";
import { runScript, type Log } from "../log.ts";
import { deployArgs, wranglerCommand } from "../webapp/wrangler.ts";
import { migrateArgs, unfilled } from "./config.ts";

const ACCOUNTS = path.resolve(import.meta.dirname, "..", "..", "accounts");

function wrangler(args: readonly string[], env: NodeJS.ProcessEnv): number | null {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: ACCOUNTS, shell: pnpm.shell, stdio: ["ignore", "inherit", "inherit"], env }).status;
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const skipUnfilled = args.includes("--skip-unfilled");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  if (!dryRun && (!env["CLOUDFLARE_API_TOKEN"] || !env["CLOUDFLARE_ACCOUNT_ID"])) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set");

  const missing = unfilled(readFileSync(path.join(ACCOUNTS, "wrangler.toml"), "utf8"), target);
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
  log.notice(`wrangler ${deployArgs(target, dryRun).join(" ")}`);
  if (wrangler(deployArgs(target, dryRun), env) !== 0) throw new Error("wrangler deploy failed");
  log.notice(dryRun ? `dry run of the ${target} target passed` : `deployed the ${target} target`);
}

await runScript("accounts:deploy", main);
