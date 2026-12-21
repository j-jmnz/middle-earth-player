// `pnpm webapp fan-made push --target test|production [--dry-run]`: fills the target's fan-made bucket (`FAN_MADE_BUCKETS`, deploy-config.ts: `ringsplayer-fan-made-test` and `ringsplayer-fan-made`, which must exist first)
// from the pinned files in `.cache/pictures` (docs/releasing.md, Web app). Each picture of a card with an origin goes in under its SHA-256, which is the path the Worker answers it at (webapp/fan-made.ts),
// unless the bucket has it already; each body is hashed against its pin just before it is stored. The bucket is listed once (bucket-api.ts, `listKeys`), so no object is read to learn
// that it is there, and a store Wrangler fails is tried again after a wait (wrangler-run.ts, `storeWithRetries`). The bucket is the publisher's own and apart from the site: a picture added or taken out of it
// is live at once, with no release, so run this before the deploy that lists the picture (`pnpm webapp build` lists it). `--dry-run` stores nothing: it lists what it would store, and asks the bucket
// what it has only when CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are set (a read). The asset mirror never holds these files (scripts/data/mirror/run.ts). Wrangler reads the two variables from the environment, and the listing reads them here.
import { readFileSync } from "node:fs";
import path from "node:path";

import { flagValue } from "../args.ts";
import { PICTURE_CACHE_DIR } from "../data/paths.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { listKeys } from "./bucket-api.ts";
import { loadFanMade } from "./fan-made-data.ts";
import { checkedBody, pushPlan } from "./fan-made-push.ts";
import { putArgs } from "./wrangler.ts";
import { FAN_MADE_BUCKETS } from "./deploy-config.ts";
import { storeWithRetries } from "./wrangler-run.ts";

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] !== "push") throw new Error("usage: pnpm webapp fan-made push --target test|production [--dry-run]");
  const target = flagValue(args, "--target");
  if (target !== "test" && target !== "production") throw new Error("--target is test or production");
  const dryRun = args.includes("--dry-run");
  const env: NodeJS.ProcessEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" };
  const signedIn = Boolean(env["CLOUDFLARE_API_TOKEN"] && env["CLOUDFLARE_ACCOUNT_ID"]);
  if (!dryRun && !signedIn) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set (docs/releasing.md, Web app)");
  const bucket = FAN_MADE_BUCKETS[target];

  const plan = loadFanMade();
  if (plan.pictures.length === 0) {
    log.notice("no card has an origin and a pinned picture: nothing to store");
    return;
  }
  let asked: ((sha: string) => boolean) | null = null;
  if (signedIn) {
    const held = await listKeys(bucket, "", { id: env["CLOUDFLARE_ACCOUNT_ID"] ?? "", token: env["CLOUDFLARE_API_TOKEN"] ?? "" });
    log.notice(`${bucket} holds ${held.size} objects`);
    asked = (sha) => held.has(sha);
  }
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
    storeWithRetries(putArgs(bucket, picture.sha256, file, picture.type), env, `${picture.key} in ${bucket}`, log);
  }
  log.notice(`${bucket}: ${store.length} stored, ${present.length} there already`);
}

await runScript("webapp:fan-made", main);
