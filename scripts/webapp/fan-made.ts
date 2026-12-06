// `pnpm webapp fan-made push --target test|production [--dry-run]`: fills the target's fan-made bucket (`ringsplayer-fan-made-test`, `ringsplayer-fan-made`, the FAN_MADE binding of webapp/wrangler.toml)
// from the pinned files in `.cache/pictures` (docs/releasing.md, Web app). Each picture of a card with an origin goes in under its SHA-256, which is the path the Worker answers it at (webapp/fan-made.ts),
// unless the bucket has it already; each body is hashed against its pin just before it is stored. The bucket is the publisher's own and apart from the site: a picture added or taken out of it
// is live at once, with no release, so run this before the deploy that lists the picture (`pnpm webapp build` lists it). `--dry-run` stores nothing: it lists what it would store, and asks the bucket
// what it has only when CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are set (a read). The asset mirror never holds these files (scripts/data/mirror/run.ts). Wrangler reads the two variables from the environment.
import { readFileSync } from "node:fs";
import path from "node:path";

import { flagValue } from "../args.ts";
import { PICTURE_CACHE_DIR } from "../data/paths.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { loadFanMade } from "./fan-made-data.ts";
import { checkedBody, pushPlan } from "./fan-made-push.ts";
import { bucketOf, existsArgs, putArgs } from "./wrangler.ts";
import { wrangler } from "./wrangler-run.ts";

const WEBAPP = path.resolve(import.meta.dirname, "..", "..", "webapp");

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] !== "push") throw new Error("usage: pnpm webapp fan-made push --target test|production [--dry-run]");
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  const signedIn = Boolean(env["CLOUDFLARE_API_TOKEN"] && env["CLOUDFLARE_ACCOUNT_ID"]);
  if (!dryRun && !signedIn) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set (docs/releasing.md, Web app)");
  const bucket = bucketOf(readFileSync(path.join(WEBAPP, "wrangler.toml"), "utf8"), target, "FAN_MADE");
  if (!bucket) throw new Error(`webapp/wrangler.toml has no FAN_MADE bucket for the ${target} target`);

  const plan = loadFanMade();
  if (plan.pictures.length === 0) {
    log.notice("no card has an origin and a pinned picture: nothing to store");
    return;
  }
  const asked = signedIn ? (sha: string) => wrangler(existsArgs(bucket, sha), env, "drop").status === 0 : null;
  const { store, present } = pushPlan(plan.pictures, asked);
  if (dryRun) {
    for (const picture of store) log.notice(`dry run: would store ${picture.key} (${bytes(picture.size)}) as ${bucket}/${picture.sha256}`);
    log.notice(`dry run: ${store.length} to store, ${present.length} in ${bucket} already${asked ? "" : " (the bucket was not asked: no Cloudflare variables set)"}`);
    return;
  }
  for (const picture of store) {
    const file = path.join(PICTURE_CACHE_DIR, picture.file);
    checkedBody(picture, new Uint8Array(readFileSync(file)));
    log.notice(`storing ${picture.key} (${bytes(picture.size)}) as ${bucket}/${picture.sha256}`);
    if (wrangler(putArgs(bucket, picture.sha256, file, picture.type), env, "inherit").status !== 0) throw new Error(`wrangler could not store ${picture.key} in ${bucket}`);
  }
  log.notice(`${bucket}: ${store.length} stored, ${present.length} there already`);
}

await runScript("webapp:fan-made", main);
