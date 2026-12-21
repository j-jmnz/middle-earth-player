// The fan-made bucket's part of `pnpm webapp deploy` (deploy.ts; docs/releasing.md, Web app). Cloudflare refuses a deploy that binds a bucket which does not exist, so `webapp/wrangler.toml`
// binds no FAN_MADE bucket: the deploy adds the binding to the configuration it passes to Wrangler only when the build's list of files (`offline-files.json`) names a fan-made picture. Each target's
// bucket name is here, where `pnpm webapp fan-made push` reads it too. Pure, so deploy.test.ts runs it.
import { FAN_MADE_BINDING } from "../../webapp/fan-made.ts";
import { LANGUAGE_BINDING, LANGUAGE_CODES, languageKey, type LanguageCode } from "../../webapp/language.ts";
import type { Target } from "./wrangler.ts";

/** The bucket each target keeps its fan-made pictures in, apart from the big files' and the asset mirror's. */
export const FAN_MADE_BUCKETS: Record<Target, string> = { test: "ringsplayer-fan-made-test", production: "ringsplayer-fan-made" };

/** The file names (the SHA-256 of each picture) the list puts in a fan-made folder of pictures, a folder being one that names an `origin`. Empty for an official-only build or anything that is no list. */
export function fanMadeHashes(list: unknown): string[] {
  const pictures = (list as { kinds?: { pictures?: unknown } } | null)?.kinds?.pictures;
  if (!Array.isArray(pictures)) return [];
  return pictures.flatMap((folder: { origin?: unknown; files?: unknown } | null) => (typeof folder?.origin === "string" && typeof folder.files === "object" && folder.files !== null ? Object.keys(folder.files) : []));
}

/** The private bucket each target keeps its Spanish and German pictures in, apart from the fan-made ones' so that one language's files can be removed alone. */
export const LANGUAGE_BUCKETS: Record<Target, string> = { test: "ringsplayer-language-test", production: "ringsplayer-language" };

/** The SHA-256 of each language picture a build lists, by language code, from the build's `.language-files.json`. Empty for each language of anything that is no such list. */
export function languageHashes(list: unknown): Record<LanguageCode, string[]> {
  const read = (code: LanguageCode): string[] => {
    const hashes = (list as Record<string, unknown> | null)?.[code];
    return Array.isArray(hashes) ? hashes.filter((hash): hash is string => typeof hash === "string") : [];
  };
  return { es: read("es"), de: read("de") };
}

/** The first picture each listed language has, as its bucket key: what the deploy asks the bucket for before it binds it. */
export const languageSpotKeys = (hashes: Record<LanguageCode, readonly string[]>): string[] => LANGUAGE_CODES.flatMap((code) => (hashes[code][0] === undefined ? [] : [languageKey(code, hashes[code][0])]));

/**
 * `wrangler.toml` with the target's FAN_MADE binding added while the build lists a fan-made picture (`hashes`), and its LANGUAGE_PICTURES binding while it lists a language picture (`language`);
 * as it is while it lists neither.
 */
export function deployConfig(toml: string, target: Target, hashes: readonly string[], language: boolean = false): string {
  const table = target === "production" ? "env.production.r2_buckets" : "r2_buckets";
  const fanMade = hashes.length === 0 ? "" : `\n\n# Added by pnpm webapp deploy: the build lists fan-made pictures.\n[[${table}]]\nbinding = "${FAN_MADE_BINDING}"\nbucket_name = "${FAN_MADE_BUCKETS[target]}"`;
  const languages = !language ? "" : `\n\n# Added by pnpm webapp deploy: the build lists language pictures.\n[[${table}]]\nbinding = "${LANGUAGE_BINDING}"\nbucket_name = "${LANGUAGE_BUCKETS[target]}"`;
  return fanMade === "" && languages === "" ? toml : `${toml.trimEnd()}${fanMade}${languages}\n`;
}

/** The message of a deploy whose build lists language pictures while the target's bucket lacks one (the bucket does not exist, or the push has not run). */
export const languageMissing = (target: Target, key: string): string =>
  `The build lists language pictures, but ${LANGUAGE_BUCKETS[target]} has no object ${key}: create the bucket if it does not exist, then run pnpm webapp language push --target ${target} before this deploy (docs/releasing.md, Web app)`;

/** The message of a deploy whose build lists fan-made pictures while the target's bucket lacks one (the bucket does not exist, or the push has not run). */
export const fanMadeMissing = (target: Target, hash: string): string =>
  `The build lists fan-made pictures, but ${FAN_MADE_BUCKETS[target]} has no object ${hash}: create the bucket if it does not exist, then run pnpm webapp fan-made push --target ${target} before this deploy (docs/releasing.md, Web app)`;

/** The listed fan-made pictures the bucket's listing lacks, each once, in the list's order. */
export const fanMadeAbsent = (hashes: readonly string[], held: ReadonlySet<string>): string[] => [...new Set(hashes)].filter((hash) => !held.has(hash));

/** The message of a deploy whose build lists fan-made pictures that the target's bucket lacks (the push was run before these pictures were pinned, or not at all). */
export const fanMadeShort = (target: Target, absent: readonly string[]): string =>
  `The build lists fan-made pictures that ${FAN_MADE_BUCKETS[target]} lacks: ${absent.length} files, the first ${absent[0] ?? ""}. A device would stop at each of them with a 404: run pnpm webapp fan-made push --target ${target} before this deploy (docs/releasing.md, Web app)`;
