// `pnpm webapp deploy --target test|production`: puts a built web export on Cloudflare (docs/releasing.md, Web app). Only the release workflow runs it for the public site.
//   0. An export that holds stand-in audio (`pnpm webapp build --stand-in-audio`, for a check) is refused: the site plays the real sounds and music.
//   1. Each file over the asset limit (`_expo/big-files.json`) goes to the target's R2 bucket under its SHA-256, unless the bucket has it already.
//   2. `wrangler deploy` uploads the static assets (Wrangler sends only the files whose content changed) and the Worker. The test site is the default environment, a `workers.dev` name
//      with its own bucket; production is `--env production`, the permanent origin.
//   3. It waits until the site's home page names the export's scripts and every script of the export loads (deployed.ts): the edge can answer the old version for a while after
//      Wrangler returns.
// The fan-made bucket's binding is added to the configuration only when the build lists a fan-made picture (deploy-config.ts), and the deploy stops first when the bucket lacks any of them.
// The bucket comes before the Worker, so a Worker never runs for a file the bucket lacks. `--dry-run` reads the list and runs Wrangler's own dry run (it builds the Worker and checks
// `wrangler.toml`), and stores and deploys nothing. `--dir` names the export (webapp/build/web). The address of the deployed Worker goes to GITHUB_OUTPUT as `url`. Wrangler reads
// CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID from the environment; no other command here takes a credential.
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { OFFLINE_LIST_FILE } from "../../src/ui/web/offline-cache.ts";
import { flagValue } from "../args.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { listKeys } from "./bucket-api.ts";
import { exportScripts, pageScripts, waitForBuild } from "./deployed.ts";
import { filesIn } from "./export-files.ts";
import { standInFilesIn } from "./stand-in-audio.ts";
import { LANGUAGE_FILES_FILE } from "../../webapp/sw/kinds.ts";
import { BIG_FILES_PATH, bigKey, parseBigFileList } from "../../webapp/big-files.ts";
import { deployConfig, fanMadeAbsent, fanMadeHashes, fanMadeMissing, fanMadeShort, FAN_MADE_BUCKETS, languageHashes, languageMissing, languageSpotKeys, LANGUAGE_BUCKETS } from "./deploy-config.ts";
import { bucketOf, deployArgs, deployedUrl, putArgs } from "./wrangler.ts";
import { objectExists, wrangler } from "./wrangler-run.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const WEBAPP = path.join(ROOT, "webapp");
/** The configuration a deploy that binds the fan-made bucket passes to Wrangler: beside `wrangler.toml`, so its relative paths mean the same. Removed after the deploy. */
const DEPLOY_CONFIG = "wrangler.deploy.toml";

/** How long the deploy waits for the site to serve the new build (step 3). */
const SERVED_TIMEOUT_MS = 5 * 60_000;
/** How many asks in a row, 5 s apart, must find the build served before the smoke runs (`scripts/webapp/deployed.ts`): about half a minute of steady answers. */
const SERVED_IN_A_ROW = 6;

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const dir = path.resolve(flagValue(args, "--dir") ?? path.join(WEBAPP, "build", "web"));
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  if (!dryRun && (!env["CLOUDFLARE_API_TOKEN"] || !env["CLOUDFLARE_ACCOUNT_ID"])) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set (docs/releasing.md, Web app)");

  const standIns = standInFilesIn(dir);
  if (standIns.length > 0) {
    throw new Error(`${standIns.length} audio files of ${dir} are stand-ins made for a check (${standIns[0]}): the site must carry the real sounds and music, so this export is not deployed. Build it from assets that hold them (the asset mirror, docs/releasing.md, Web app)`);
  }
  const list = parseBigFileList(JSON.parse(readFileSync(path.join(dir, BIG_FILES_PATH.slice(1)), "utf8")));
  if (!list) throw new Error(`${path.join(dir, BIG_FILES_PATH.slice(1))} is not a list of big files: build the web app first (pnpm webapp build)`);
  const bucket = bucketOf(readFileSync(path.join(WEBAPP, "wrangler.toml"), "utf8"), target);
  if (list.files.length > 0 && !bucket) throw new Error(`webapp/wrangler.toml has no BIG_FILES bucket for the ${target} target`);

  for (const file of list.files) {
    const where = `${bucket}/${bigKey(file)}`;
    if (dryRun) {
      log.notice(`dry run: would store ${file.path} (${bytes(file.size)}) as ${where}`);
      continue;
    }
    if (bucket && objectExists(bucket, bigKey(file), env)) {
      log.notice(`${file.path} is in ${bucket} already`);
      continue;
    }
    log.notice(`storing ${file.path} (${bytes(file.size)}) as ${where}`);
    if (bucket && wrangler(putArgs(bucket, bigKey(file), path.join(dir, file.path), file.type), env, "inherit").status !== 0) throw new Error(`wrangler could not store ${file.path} in ${bucket}`);
  }

  // A build that lists no fan-made picture deploys the committed configuration as it is.
  const listFile = path.join(dir, OFFLINE_LIST_FILE);
  const hashes = fanMadeHashes(existsSync(listFile) ? JSON.parse(readFileSync(listFile, "utf8")) : null);
  const first = hashes[0];
  if (first !== undefined) {
    log.notice(`the build lists ${hashes.length} fan-made pictures: binding ${FAN_MADE_BUCKETS[target]}`);
    // With the Cloudflare variables the whole listing is compared with the build's list (pictures pinned after the last push leave the first one held); without them only the first is asked.
    const id = env["CLOUDFLARE_ACCOUNT_ID"];
    const token = env["CLOUDFLARE_API_TOKEN"];
    if (!dryRun && id && token) {
      const absent = fanMadeAbsent(hashes, await listKeys(FAN_MADE_BUCKETS[target], "", { id, token }));
      if (absent.length > 0) throw new Error(fanMadeShort(target, absent));
    } else if (!dryRun) {
      log.notice("no Cloudflare variables: the bucket's listing is not compared with the build's list, so only the first picture is checked");
      if (!objectExists(FAN_MADE_BUCKETS[target], first, env)) throw new Error(fanMadeMissing(target, first));
    }
  }
  // Likewise for the language pictures: the build writes the lists it holds beside the export (build.ts), and the bucket is bound only when one is listed.
  const languageFile = path.join(dir, LANGUAGE_FILES_FILE);
  const language = languageHashes(existsSync(languageFile) ? JSON.parse(readFileSync(languageFile, "utf8")) : null);
  const spotKeys = languageSpotKeys(language);
  if (spotKeys.length > 0) {
    log.notice(`the build lists ${language.es.length} Spanish and ${language.de.length} German pictures: binding ${LANGUAGE_BUCKETS[target]}`);
    const lacking = spotKeys.find((key) => !dryRun && !objectExists(LANGUAGE_BUCKETS[target], key, env));
    if (lacking !== undefined) throw new Error(languageMissing(target, lacking));
  }
  const config = first === undefined && spotKeys.length === 0 ? undefined : DEPLOY_CONFIG;
  const configPath = path.join(WEBAPP, DEPLOY_CONFIG);
  if (config) writeFileSync(configPath, deployConfig(readFileSync(path.join(WEBAPP, "wrangler.toml"), "utf8"), target, hashes, spotKeys.length > 0));
  const output = mkdtempSync(path.join(tmpdir(), "wrangler-output-"));
  try {
    const outputFile = path.join(output, "events.ndjson");
    log.notice(`wrangler ${deployArgs(target, dryRun, config).join(" ")}`);
    if (wrangler(deployArgs(target, dryRun, config), { ...env, WRANGLER_OUTPUT_FILE_PATH: outputFile }, "inherit").status !== 0) throw new Error("wrangler deploy failed");
    const url = dryRun ? null : deployedUrl(existsSync(outputFile) ? readFileSync(outputFile, "utf8") : "");
    if (!dryRun && !url) throw new Error("wrangler deployed but its output names no address");
    if (url) {
      log.notice(`deployed to ${url}`);
      const scripts = pageScripts(readFileSync(path.join(dir, "index.html"), "utf8"));
      const all = exportScripts(filesIn(dir).map((file) => file.path));
      const tries = await waitForBuild(url, scripts, all, (address, init) => fetch(address, init), { timeoutMs: SERVED_TIMEOUT_MS, everyMs: 5000, inARow: SERVED_IN_A_ROW, sleep, now: Date.now });
      log.notice(`${url} serves the deployed build (${tries} ${tries === 1 ? "ask" : "asks"})`);
      if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `url=${url}\n`);
    }
  } finally {
    rmSync(output, { recursive: true, force: true });
    rmSync(configPath, { force: true });
  }
}

await runScript("webapp:deploy", main);
