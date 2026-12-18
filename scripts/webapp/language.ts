// `pnpm webapp language push --target test|production [--dry-run]`: fills the target's language bucket (`LANGUAGE_BUCKETS`, deploy-config.ts: `ringsplayer-language-test` and `ringsplayer-language`, which must
// exist first) with the Spanish and German pictures `pnpm assets language` prepared (docs/releasing.md, Web app). Each file in `.cache/language-prepared/<spanish|german>/<sha256>` that the lists
// (src/screens/images/language/es.ts and de.ts) name goes in as `es/<sha256>` or `de/<sha256>`, the path the Worker answers it at (webapp/language.ts), unless the bucket has it already; each body is hashed
// against its name just before it is stored. The bucket is listed once per language (bucket-api.ts, `listKeys`), and a store Wrangler fails is tried again after a wait
// (`PUT_WAITS_MS`), since the API allows 1200 requests in 5 minutes and answers 429 past that. When every file is held it writes each language's manifest (`es/files.json`, `de/files.json`: the rows it pushed) last: a release's pack lists a language
// from that manifest only (language-data.ts), so a release never offers a picture the bucket lacks. Run it before the release. `--dry-run` stores nothing: it lists what it would store, and asks the bucket what it has only when
// CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are set (a read). Wrangler reads the two variables from the environment, and the listing reads them here.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { GERMAN_FILES } from "../../src/screens/images/language/de.ts";
import { SPANISH_FILES } from "../../src/screens/images/language/es.ts";
import { flagValue } from "../args.ts";
import { LANGUAGES, PREPARED_DIR } from "../build/pack-language.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { listKeys } from "./bucket-api.ts";
import { LANGUAGE_BUCKETS } from "./deploy-config.ts";
import { checkedLanguageBody, languagePlan, manifestKey, pushes, pushLanguages, unprepared, unpreparedMessage } from "./language-push.ts";
import { putArgs } from "./wrangler.ts";
import { wrangler } from "./wrangler-run.ts";

const ROWS = { es: SPANISH_FILES, de: GERMAN_FILES };

/** The waits before each new attempt at a store Wrangler failed, in milliseconds: a 429 lasts until the account's 5-minute allowance comes back. */
const PUT_WAITS_MS: readonly number[] = [30_000, 60_000, 120_000, 300_000];

/** Blocks this process for `ms`: the push runs Wrangler synchronously, one file at a time. */
const pause = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs Wrangler's store until it succeeds, waiting `PUT_WAITS_MS` between attempts (the object is named by its hash, so a second store of it changes nothing); throws past the last wait. */
function storeWithRetries(args: readonly string[], env: NodeJS.ProcessEnv, what: string, log: Log): void {
  for (let attempt = 0; ; attempt += 1) {
    if (wrangler(args, env, "inherit").status === 0) return;
    const wait = PUT_WAITS_MS[attempt];
    if (wait === undefined) throw new Error(`wrangler could not store ${what}`);
    log.warn(`wrangler could not store ${what}: trying again in ${wait / 1000} s`);
    pause(wait);
  }
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] !== "push") throw new Error("usage: pnpm webapp language push --target test|production [--dry-run]");
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  const signedIn = Boolean(env["CLOUDFLARE_API_TOKEN"] && env["CLOUDFLARE_ACCOUNT_ID"]);
  if (!dryRun && !signedIn) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set (docs/releasing.md, Web app)");
  const bucket = LANGUAGE_BUCKETS[target];

  const folderOf = (code: string): string => LANGUAGES.find((language) => language.code === code)?.language ?? code;
  const fileOf = (code: string, sha: string): string => path.join(PREPARED_DIR, folderOf(code), sha);
  const all = LANGUAGES.flatMap((language) => pushes(language.code, ROWS[language.code]));
  if (all.length === 0) {
    log.notice("the lists name no Spanish or German picture: nothing to store (pnpm assets language writes them)");
    return;
  }
  const missing = unprepared(all, (code, sha) => existsSync(fileOf(code, sha)));
  if (missing.length > 0) throw new Error(unpreparedMessage(missing));
  let asked: ((key: string) => boolean) | null = null;
  if (signedIn) {
    const account = { id: env["CLOUDFLARE_ACCOUNT_ID"] ?? "", token: env["CLOUDFLARE_API_TOKEN"] ?? "" };
    const held = new Set<string>();
    for (const language of LANGUAGES) for (const key of await listKeys(bucket, `${language.code}/`, account)) held.add(key);
    log.notice(`${bucket} holds ${held.size} objects under ${LANGUAGES.map((language) => `${language.code}/`).join(" and ")}`);
    asked = (key) => held.has(key);
  }
  if (dryRun) {
    const { store, present } = languagePlan(all, asked);
    for (const push of store) log.notice(`dry run: would store ${push.key} (${bytes(push.row.size)}) as ${bucket}/${push.key}`);
    log.notice(`dry run: ${store.length} to store, ${present.length} in ${bucket} already${asked ? "" : " (the bucket was not asked: no Cloudflare variables set)"}`);
    log.notice(`dry run: would write ${LANGUAGES.filter((language) => ROWS[language.code].length > 0).map((language) => `${bucket}/${manifestKey(language.code)}`).join(" and ")} once every file is held`);
    return;
  }
  const scratch = mkdtempSync(path.join(tmpdir(), "language-manifest-"));
  try {
    const { stored, present: held } = pushLanguages(ROWS, {
      has: asked,
      put: (push) => {
        const file = fileOf(push.code, push.row.sha256);
        checkedLanguageBody(push, new Uint8Array(readFileSync(file)));
        log.notice(`storing ${push.key} (${bytes(push.row.size)}) as ${bucket}/${push.key}`);
        storeWithRetries(putArgs(bucket, push.key, file, "image/jpeg"), env, `${push.key} in ${bucket}`, log);
      },
      putManifest: (code, body) => {
        const file = path.join(scratch, `${code}.json`);
        writeFileSync(file, body);
        log.notice(`every ${code} picture is held: writing ${bucket}/${manifestKey(code)}`);
        storeWithRetries(putArgs(bucket, manifestKey(code), file, "application/json"), env, `${manifestKey(code)} in ${bucket}`, log);
      },
    });
    log.notice(`${bucket}: ${stored} stored, ${held} there already`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

await runScript("webapp:language", main);
