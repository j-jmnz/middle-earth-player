// `pnpm webapp language push --target test|production [--dry-run] [--drop-rows] [--replace-damaged]`: fills the target's language bucket (`LANGUAGE_BUCKETS`, deploy-config.ts: `ringsplayer-language-test` and `ringsplayer-language`, which must
// exist first) with the Spanish and German pictures `pnpm assets language` prepared (docs/releasing.md, Web app). Each file in `.cache/language-prepared/<spanish|german>/<sha256>` that the lists
// (src/screens/images/language/es.ts and de.ts) name goes in as `es/<sha256>` or `de/<sha256>`, the path the Worker answers it at (webapp/language.ts), unless the bucket has it already; each body is hashed
// against its name just before it is stored. The bucket is listed once per language (bucket-api.ts, `listKeys`), and a store Wrangler fails is tried again after a wait
// (wrangler-run.ts, `storeWithRetries`), since the API allows 1200 requests in 5 minutes and answers 429 past that. When every file is held it writes each language's manifest (`es/files.json`, `de/files.json`: the rows it pushed) last: a release's pack lists a language
// from that manifest only (language-data.ts), so a release never offers a picture the bucket lacks. Run it before the release. `--dry-run` stores nothing: it lists what it would store, and asks the bucket what it has only when
// CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are set (a read). A listed file may be in the bucket alone (a partial preparation, scripts/build/pack-language-partial.ts). The order and the guard on each
// manifest are language-run.ts's. Wrangler reads the two variables from the environment, and the listing reads them here.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { GERMAN_FILES } from "../../src/screens/images/language/de.ts";
import { SPANISH_FILES } from "../../src/screens/images/language/es.ts";
import { flagValue } from "../args.ts";
import { LANGUAGES, PREPARED_DIR, readPreparedFrom } from "../build/pack-language.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { listKeys } from "./bucket-api.ts";
import { LANGUAGE_BUCKETS } from "./deploy-config.ts";
import { manifestReader } from "./language-data.ts";
import { checkedLanguageBody, manifestKey } from "./language-push.ts";
import { runPush } from "./language-run.ts";
import { putArgs } from "./wrangler.ts";
import { storeWithRetries } from "./wrangler-run.ts";

const ROWS = { es: SPANISH_FILES, de: GERMAN_FILES };

const USAGE = "usage: pnpm webapp language push --target test|production [--dry-run] [--drop-rows] [--replace-damaged]";

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] !== "push") throw new Error(USAGE);
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  const account = env["CLOUDFLARE_API_TOKEN"] && env["CLOUDFLARE_ACCOUNT_ID"] ? { id: env["CLOUDFLARE_ACCOUNT_ID"], token: env["CLOUDFLARE_API_TOKEN"] } : null;
  const bucket = LANGUAGE_BUCKETS[target];

  const folderOf = (code: string): string => LANGUAGES.find((language) => language.code === code)?.language ?? code;
  const fileOf = (code: string, sha: string): string => path.join(PREPARED_DIR, folderOf(code), sha);
  const scratch = mkdtempSync(path.join(tmpdir(), "language-manifest-"));
  try {
    await runPush({
      rows: ROWS,
      bucket,
      dryRun: args.includes("--dry-run"),
      dropRows: args.includes("--drop-rows"),
      replaceDamaged: args.includes("--replace-damaged"),
      preparedFrom: readPreparedFrom(),
      notice: (line) => log.notice(line),
      io: {
        list: account && (async () => new Set((await Promise.all(LANGUAGES.map((language) => listKeys(bucket, `${language.code}/`, account)))).flatMap((keys) => [...keys]))),
        read: account && manifestReader(bucket, account),
        held: (code, sha) => existsSync(fileOf(code, sha)),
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
      },
    });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

await runScript("webapp:language", main);
