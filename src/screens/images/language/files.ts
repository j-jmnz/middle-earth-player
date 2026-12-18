import type { FanMadeFile } from "../fan-made/files";

// The card pictures by language (docs/architecture.md, Language pictures on every platform): the Italian community's own bucket and the shape of a row of the generated lists (it.ts, written by pnpm data build from
// data/raw/italian/files.json; es.ts and de.ts, written by pnpm assets language with PACK_LANGUAGE=1). A Spanish or German picture is the project's own copy, asked at the site (`siteUrl`).
export const ITALIAN_BUCKET = "https://il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com";

/** The languages a player can download pictures in, in the order the Storage page lists them. */
export const LANGUAGE_CODES = ["it", "es", "de"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

/** One picture a list names. `key` is `<code>` for side A and `<code>.B` for side B; `path` is the object's key on the Italian bucket, or `<language>/<sha256>` on the site. */
export type LanguageFile = { key: string; path: string; sha256: string; size: number; width: number; height: number };
export type ItalianFile = LanguageFile;

/** The one group the queue runs for the Italian pictures (the queue's `publisher`, images/fan-made/run.ts). */
export const ITALIAN = "language:it";

/** The group of a language's pictures: `language:it`, `language:es`, `language:de`. */
export const groupOf = (code: LanguageCode): string => `language:${code}`;

/** The language a group names, or null for any other group. */
export const languageOfGroup = (group: string): LanguageCode | null => LANGUAGE_CODES.find((code) => groupOf(code) === group) ?? null;

/** The statuses that mean the bucket has no such picture: S3 answers 403 for an object it lacks when the caller may not list. */
export const ITALIAN_ABSENT: readonly number[] = [403, 404, 410];

/** The statuses that mean the site has no such picture (the Worker answers 404). */
export const SITE_ABSENT: readonly number[] = [404, 410];

/** The statuses that mean the server of a language has no such picture. */
export const absentOf = (code: LanguageCode): readonly number[] => (code === "it" ? ITALIAN_ABSENT : SITE_ABSENT);

// A folder of digits, a file of digits with an optional side letter and `.jpg`; the folder is the file's code without its last three digits (the owner's file rule, docs/architecture.md, Language pictures on every platform).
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

/** Where the desktop and the web page read a kept picture of a language, on their own origin: `/pictures-it/`, `/pictures-es/`, `/pictures-de/` (desktop/policy.ts, which policy.test.ts holds equal). */
export const picturesPathOf = (code: LanguageCode): string => `/pictures-${code}/`;

/** Where the page reads a kept Italian picture. */
export const LANGUAGE_PICTURES_PATH = picturesPathOf("it");

/** The folder of the site the Spanish and German pictures are asked at (webapp/language.ts, `LANGUAGE_PATH`), after the site's origin. */
export const SITE_PICTURES_PATH = "/pictures/";

/** The site's permanent origin, which a phone and the desktop ask (desktop/policy.ts, `FAN_MADE_SITE`, which policy.test.ts holds equal). The web app asks its own origin. */
export const SITE = "https://ringsplayer.app";

/** Whether a string is the site path of a Spanish or German picture: `es/<sha256>` or `de/<sha256>`. */
export const isSitePath = (path: string): boolean => /^(?:es|de)\/[0-9a-f]{64}$/.test(path);

/** The address of a Spanish or German picture on the site, or null for a path of any other form. desktop/policy.ts permits exactly this form, and policy.test.ts holds the two equal. */
export const siteUrl = (path: string): string | null => (isSitePath(path) ? `${SITE}${SITE_PICTURES_PATH}${path}` : null);

/** The address a page of origin `origin` asks for a picture of a language: Italian on the owner's bucket, Spanish and German on the page's own origin. Null for a path of any other form. */
export const addressOf = (code: LanguageCode, path: string, origin: string = SITE): string | null =>
  code === "it" ? languageUrl(path) : isSitePath(path) && path.startsWith(`${code}/`) ? `${origin}${SITE_PICTURES_PATH}${path}` : null;

/** The rows as the queue reads them: each with its language's group as its publisher. */
export const queueFiles = (files: readonly LanguageFile[], code: LanguageCode = "it"): FanMadeFile[] => files.map((file) => ({ key: file.key, publisher: groupOf(code), sha256: file.sha256, size: file.size, width: file.width, height: file.height }));

/** The bucket path of each hash (two keys with the same bytes share one). */
export const pathsOf = (files: readonly LanguageFile[]): Map<string, string> => new Map(files.map((file) => [file.sha256, file.path]));

/** The key a held Italian picture is published under in the image store, beside the English one it does not replace. */
export const italianKey = (key: string): string => `it:${key}`;

/** The key a held picture of a language is published under in the image store: `it:<key>`, `es:<key>`, `de:<key>`. */
export const languageKey = (code: LanguageCode, key: string): string => `${code}:${key}`;

/**
 * One prepared Spanish or German picture (es.ts, de.ts; plan docs/plans/spanish-german-pictures.md): `key` is `<code>` for side A and `<code>.B` for side B, as for the Italian rows;
 * `sha256`, `size`, `width` and `height` are the prepared JPEG's, which the site serves at `https://ringsplayer.app/pictures/<language>/<sha256>`.
 */
export type PreparedFile = { key: string; sha256: string; size: number; width: number; height: number };

/** The rows of a prepared list as the queue reads them: each picture's path is `<language>/<sha256>`, which the site answers. */
export const fromPrepared = (code: "es" | "de", files: readonly PreparedFile[]): LanguageFile[] => files.map((file) => ({ ...file, path: `${code}/${file.sha256}` }));
