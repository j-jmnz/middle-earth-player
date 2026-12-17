// The Spanish and German pictures a release prepares (docs/development.md, Fan-made pictures in a build; plan docs/plans/spanish-german-pictures.md). Each original that
// `pnpm data sync spanish german` pinned is scaled to the English pictures' size and format (at most MAX_SIDE on the long side, JPEG) and kept under its own SHA-256 in
// `.cache/language-prepared/<language>/<sha256>`, the folder the push to the site's bucket reads. The rows (key, SHA-256, size, pixels of the prepared file) are written to
// src/screens/images/language/es.ts and de.ts, which the app reads to offer and verify a download. No build bundles a language picture. A plain pack (`PACK_LANGUAGE` unset) writes
// the empty lists, reads no file and makes no request. An original the cache lacks comes from the asset mirror, then its source URL, checked against its pin. A German photo is not
// straightened or cut. Preparing is deterministic for an original and a pinned sharp version, so a second run writes the same files.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import type { LanguageCode } from "../../webapp/language.ts";
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import { mirrorFromEnv, mirrorReader } from "../data/mirror/client.ts";
import { ROOT } from "../data/paths.ts";
import { fetchAtPin, sha256 } from "../data/sources/fetch.ts";
import { eachAtOnce, languageCacheDir, languagePinPath, languageRawPath, politeGet, type LanguageFile, type LanguageSource } from "../data/sources/language-pictures.ts";
import { bytes, isDirectRun, runPack, type Log } from "../log.ts";

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_LANGUAGE";

/** The prepared picture's long side, the English pictures' (pack-scans.ts, `MAX_SIDE`; the test holds the two equal). */
export const PREPARED_SIDE = 1200;

/** Where the prepared files wait for the push: `<dir>/<language>/<sha256>`. */
export const PREPARED_DIR = path.join(ROOT, ".cache", "language-prepared");

const AT_ONCE = 4;

export type Language = { language: LanguageSource; code: LanguageCode; exportName: string; file: string };
export const LANGUAGES: readonly Language[] = [
  { language: "spanish", code: "es", exportName: "SPANISH_FILES", file: "es.ts" },
  { language: "german", code: "de", exportName: "GERMAN_FILES", file: "de.ts" },
];

/** The key a picture has in the list and the image store: `<code>` for side A, `<code>.B` for side B. */
export const keyOf = (row: Pick<LanguageFile, "code" | "side">): string => (row.side === "B" ? `${row.code}.B` : row.code);

/** An original scaled to PREPARED_SIDE on its long side (never enlarged) as a JPEG, the English pictures' format; metadata is dropped, the picture is neither turned nor cut. */
export async function prepareOriginal(body: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await sharp(body).resize({ width: PREPARED_SIDE, height: PREPARED_SIDE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85, mozjpeg: true }).toBuffer());
}

/** The source of es.ts or de.ts: one row a line, in key order. */
export function listSource(language: Language, rows: readonly PreparedFile[]): string {
  const lines = rows.map((row) => `  { key: ${JSON.stringify(row.key)}, sha256: ${JSON.stringify(row.sha256)}, size: ${row.size}, width: ${row.width}, height: ${row.height} },`);
  const body = lines.length > 0 ? `\n${lines.join("\n")}\n` : "";
  const name = language.language === "spanish" ? "Spanish" : "German";
  return `import type { PreparedFile } from "./files.ts";\n\n// Leave this array empty in git. scripts/build/pack-language.ts replaces it in a release's pack (PACK_LANGUAGE=1) with the ${name} pictures it prepared (rows only: no build bundles a language picture).\nexport const ${language.exportName}: readonly PreparedFile[] = [${body}];\n`;
}

export type PrepareOptions = {
  language: LanguageSource;
  rows: readonly LanguageFile[];
  cacheDir: string;
  preparedDir: string;
  mirror: (hash: string) => Promise<Uint8Array | null>;
  get: (url: string) => Promise<{ status: number; body: Uint8Array }>;
  log: Pick<Log, "info" | "warn" | "debug">;
  retryWaitsMs?: readonly number[];
};

/** The original of a row: the cache at its pin, else the asset mirror, else its source URL, each checked against the pin and kept in the cache. */
export async function loadOriginal(row: LanguageFile, options: PrepareOptions): Promise<Uint8Array> {
  const cached = path.join(options.cacheDir, path.basename(languagePinPath(options.language, row)));
  if (existsSync(cached)) {
    const body = new Uint8Array(readFileSync(cached));
    if (sha256(body) === row.sha256) return body;
  }
  let body = await options.mirror(row.sha256);
  if (!body) {
    const fetched = await fetchAtPin(row.url, row.sha256, async (url) => {
      const answer = await options.get(url);
      if (answer.status !== 200) throw new Error(`GET ${url} answered ${answer.status}`);
      return answer.body;
    }, options.log as Log, options.retryWaitsMs);
    if (fetched.hash !== row.sha256) throw new Error(`${row.url} has sha256 ${fetched.hash}, pinned ${row.sha256}. Run pnpm data sync ${options.language} and check the change.`);
    body = fetched.body;
  }
  mkdirSync(options.cacheDir, { recursive: true });
  writeFileSync(cached, body);
  return body;
}

/** Prepares every row's original, writes each prepared file under its SHA-256 and returns the rows in key order. A failure of any file throws, never a shorter list. */
export async function prepareLanguage(options: PrepareOptions): Promise<PreparedFile[]> {
  const out = path.join(options.preparedDir, options.language);
  mkdirSync(out, { recursive: true });
  const prepared: PreparedFile[] = [];
  await eachAtOnce(options.rows, AT_ONCE, async (row) => {
    const picture = await prepareOriginal(await loadOriginal(row, options));
    const meta = await sharp(picture).metadata();
    const hash = sha256(picture);
    const file = path.join(out, hash);
    if (!existsSync(file) || sha256(readFileSync(file)) !== hash) writeFileSync(file, picture);
    prepared.push({ key: keyOf(row), sha256: hash, size: picture.byteLength, width: meta.width ?? 0, height: meta.height ?? 0 });
  });
  const rows = prepared.sort((a, b) => a.key.localeCompare(b.key));
  const total = rows.reduce((sum, row) => sum + row.size, 0);
  options.log.info(`${rows.length} ${options.language} picture${rows.length === 1 ? "" : "s"} prepared (${bytes(total)}) in ${out}`);
  return rows;
}

const rowsOf = (language: LanguageSource): LanguageFile[] => {
  const raw = languageRawPath(language);
  return existsSync(raw) ? (JSON.parse(readFileSync(raw, "utf8")) as { files: LanguageFile[] }).files : [];
};

/**
 * Writes src/screens/images/language/es.ts and de.ts under `root`. Not asked: both empty, and nothing is read or requested. Asked: each language's pinned originals are prepared (files under
 * `preparedDir`) and listed.
 */
export async function packLanguage(options: { root: string; asked: boolean; preparedDir: string; cacheDir?: (language: LanguageSource) => string; mirror: PrepareOptions["mirror"]; get: PrepareOptions["get"]; rowsOf?: typeof rowsOf; log: PrepareOptions["log"] }): Promise<Record<LanguageSource, PreparedFile[]>> {
  const result: Record<LanguageSource, PreparedFile[]> = { spanish: [], german: [] };
  for (const language of LANGUAGES) {
    if (options.asked) {
      result[language.language] = await prepareLanguage({ language: language.language, rows: (options.rowsOf ?? rowsOf)(language.language), cacheDir: (options.cacheDir ?? languageCacheDir)(language.language), preparedDir: options.preparedDir, mirror: options.mirror, get: options.get, log: options.log });
    }
    writeFileSync(path.join(options.root, "src/screens/images/language", language.file), listSource(language, result[language.language]));
  }
  return result;
}

/** The pack's step, run by pack-scans.ts and by `pnpm assets language` (which always asks). */
export async function runLanguagePack(asked: boolean, log: Log): Promise<void> {
  await packLanguage({ root: ROOT, asked, preparedDir: PREPARED_DIR, mirror: asked ? mirrorReader(mirrorFromEnv(), log) : () => Promise.resolve(null), get: (url) => politeGet(url, log), log });
}

if (isDirectRun(import.meta.url)) {
  runPack("pack-language", "language pictures not prepared", (log) => runLanguagePack(true, log));
}

