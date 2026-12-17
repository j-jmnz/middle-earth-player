import type { FanMadeFile } from "../fan-made/files";

// The Italian card pictures: the community's own bucket and the shape of a row of the generated list (it.ts, written by pnpm data build from data/raw/italian/files.json).
export const ITALIAN_BUCKET = "https://il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com";

/** One picture the bucket held when it was last synced. `key` is `<code>` for side A and `<code>.B` for side B; `path` is the object's key on the bucket. */
export type ItalianFile = { key: string; path: string; sha256: string; size: number; width: number; height: number };

/** The one group the queue runs for the Italian pictures (the queue's `publisher`, images/fan-made/run.ts). */
export const ITALIAN = "language:it";

/** The statuses that mean the bucket has no such picture: S3 answers 403 for an object it lacks when the caller may not list. */
export const ITALIAN_ABSENT: readonly number[] = [403, 404, 410];

// A folder of digits, a file of digits with an optional side letter and `.jpg`; the folder is the file's code without its last three digits (the owner's file rule, docs/architecture.md, Italian pictures on every platform).
const PATH = /^(\d{2,4})\/(\d{5,7})[AB]?\.jpg$/;

/** Whether a string is an object's path on the bucket in the one form asked: `01/01001.jpg`, `01/01119A.jpg`, `900/900101.jpg`. */
export function isLanguagePath(path: string): boolean {
  const match = PATH.exec(path);
  return match !== null && match[2]?.slice(0, -3) === match[1];
}

/** The address of a picture on the bucket, or null for a path of any other form: nothing else is ever asked. desktop/policy.ts permits exactly this form, and policy.test.ts holds the two equal. */
export const languageUrl = (path: string): string | null => (isLanguagePath(path) ? `${ITALIAN_BUCKET}/${path}` : null);

/** Whether a string is a SHA-256 in lower-case hex: the name a kept Italian picture has on the device. */
export const isHash = (value: string): boolean => /^[0-9a-f]{64}$/.test(value);

/** Where the desktop page reads a kept Italian picture, on its own origin (desktop/policy.ts, `LANGUAGE_PICTURES_PATH`, which policy.test.ts holds equal). */
export const LANGUAGE_PICTURES_PATH = "/pictures-it/";

/** The rows as the queue reads them: each with the one group as its publisher. */
export const queueFiles = (files: readonly ItalianFile[]): FanMadeFile[] => files.map((file) => ({ key: file.key, publisher: ITALIAN, sha256: file.sha256, size: file.size, width: file.width, height: file.height }));

/** The bucket path of each hash (two keys with the same bytes share one). */
export const pathsOf = (files: readonly ItalianFile[]): Map<string, string> => new Map(files.map((file) => [file.sha256, file.path]));

/** The key a held Italian picture is published under in the image store, beside the English one it does not replace. */
export const italianKey = (key: string): string => `it:${key}`;

/**
 * One prepared Spanish or German picture (es.ts, de.ts; plan docs/plans/spanish-german-pictures.md): `key` is `<code>` for side A and `<code>.B` for side B, as for the Italian rows;
 * `sha256`, `size`, `width` and `height` are the prepared JPEG's, which the site serves at `https://ringsplayer.app/pictures/<language>/<sha256>`.
 */
export type PreparedFile = { key: string; sha256: string; size: number; width: number; height: number };
