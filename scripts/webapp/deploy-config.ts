// The fan-made bucket's part of `pnpm webapp deploy` (deploy.ts; docs/releasing.md, Web app). Cloudflare refuses a deploy that binds a bucket which does not exist, so `webapp/wrangler.toml`
// binds no FAN_MADE bucket: the deploy adds the binding to the configuration it passes to Wrangler only when the build's list of files (`offline-files.json`) names a fan-made picture. Each target's
// bucket name is here, where `pnpm webapp fan-made push` reads it too. Pure, so deploy.test.ts runs it.
import { FAN_MADE_BINDING } from "../../webapp/fan-made.ts";
import type { Target } from "./wrangler.ts";

/** The bucket each target keeps its fan-made pictures in, apart from the big files' and the asset mirror's. */
export const FAN_MADE_BUCKETS: Record<Target, string> = { test: "ringsplayer-fan-made-test", production: "ringsplayer-fan-made" };

/** The file names (the SHA-256 of each picture) the list puts in a fan-made folder of pictures, a folder being one that names an `origin`. Empty for an official-only build or anything that is no list. */
export function fanMadeHashes(list: unknown): string[] {
  const pictures = (list as { kinds?: { pictures?: unknown } } | null)?.kinds?.pictures;
  if (!Array.isArray(pictures)) return [];
  return pictures.flatMap((folder: { origin?: unknown; files?: unknown } | null) => (typeof folder?.origin === "string" && typeof folder.files === "object" && folder.files !== null ? Object.keys(folder.files) : []));
}

/** `wrangler.toml` with the target's FAN_MADE binding added, or as it is while the build lists no fan-made picture (`hashes` empty). */
export function deployConfig(toml: string, target: Target, hashes: readonly string[]): string {
  if (hashes.length === 0) return toml;
  const table = target === "production" ? "env.production.r2_buckets" : "r2_buckets";
  return `${toml.trimEnd()}\n\n# Added by pnpm webapp deploy: the build lists fan-made pictures.\n[[${table}]]\nbinding = "${FAN_MADE_BINDING}"\nbucket_name = "${FAN_MADE_BUCKETS[target]}"\n`;
}

/** The message of a deploy whose build lists fan-made pictures while the target's bucket lacks one (the bucket does not exist, or the push has not run). */
export const fanMadeMissing = (target: Target, hash: string): string =>
  `The build lists fan-made pictures, but ${FAN_MADE_BUCKETS[target]} has no object ${hash}: create the bucket if it does not exist, then run pnpm webapp fan-made push --target ${target} before this deploy (docs/releasing.md, Web app)`;
