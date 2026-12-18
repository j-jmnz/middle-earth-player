// The Spanish and German pictures (docs/architecture.md, Language pictures on every platform; docs/development.md, Fan-made pictures in a build). Two steps share this file.
// `pnpm assets language` is the local step before a push: each original that `pnpm data sync spanish german` pinned is scaled to the English pictures' size and format (at most MAX_SIDE on the long
// side, JPEG, alpha flattened onto black) and kept under its own SHA-256 in `.cache/language-prepared/<language>/<sha256>`, the folder `pnpm webapp language push` reads, and the rows (key, SHA-256,
// size, pixels of the prepared file) are written to src/screens/images/language/es.ts and de.ts. A release's pack (`PACK_LANGUAGE=1`) prepares nothing: it reads each language's manifest from the
// production language bucket (the rows the push wrote last, scripts/webapp/language-data.ts) and writes those rows, so a release lists only a picture the bucket holds. No manifest, or no Cloudflare
// secrets, leaves the list empty with one warning. A plain pack writes the empty lists and reads no file and makes no request. No build bundles a language picture. An original the cache lacks comes
// from the asset mirror, then its source URL, checked against its pin. A Spanish card whose title passed the upscale's check (`pnpm assets upscale spanish`) is prepared from the upscaled picture. A German photo is not straightened or cut. Preparing is deterministic for an original and a pinned sharp version.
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
import { aiEntryFor, readReport, upscaledFile } from "./upscale/report.ts";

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

/** An original scaled to PREPARED_SIDE on its long side (never enlarged) as a JPEG, the English pictures' format; metadata is dropped, the picture is neither turned nor cut. A transparent corner is flattened onto black, the colour of the English pictures' frame. */
export async function prepareOriginal(body: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await sharp(body).flatten({ background: "#000000" }).resize({ width: PREPARED_SIDE, height: PREPARED_SIDE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85, mozjpeg: true }).toBuffer());
}

/** The source of es.ts or de.ts: one row a line, in key order. */
export function listSource(language: Language, rows: readonly PreparedFile[]): string {
  const lines = rows.map((row) => `  { key: ${JSON.stringify(row.key)}, sha256: ${JSON.stringify(row.sha256)}, size: ${row.size}, width: ${row.width}, height: ${row.height} },`);
  const body = lines.length > 0 ? `\n${lines.join("\n")}\n` : "";
  const name = language.language === "spanish" ? "Spanish" : "German";
  return `import type { PreparedFile } from "./files.ts";\n\n// Leave this array empty in git. scripts/build/pack-language.ts replaces it in a release's pack (PACK_LANGUAGE=1) with the ${name} pictures the language bucket's manifest lists, and pnpm assets language with the ones it prepared (rows only: no build bundles a language picture).\nexport const ${language.exportName}: readonly PreparedFile[] = [${body}];\n`;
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
  /** The upscaled picture to prepare in place of a row's original, or null (none made, or none held at its pin). */
  upscaled?: (row: LanguageFile) => Promise<Uint8Array | null>;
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
    const picture = await prepareOriginal((await options.upscaled?.(row)) ?? (await loadOriginal(row, options)));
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

/**
 * The upscaled picture of a Spanish row (`pnpm assets upscale spanish`, data/raw/spanish/upscaled.json), read only when the report says `ai` for the original the row still has: the cache at its pin, else the asset mirror, each
 * checked against the pin. A report that names a file neither holds leaves the original in use, with one warning.
 */
export function upscaledReader(options: { language: LanguageSource; mirror: PrepareOptions["mirror"]; log: Pick<Log, "warn">; cacheDir?: string; report?: ReturnType<typeof readReport> }): PrepareOptions["upscaled"] {
  if (options.language !== "spanish") return undefined;
  const report = options.report === undefined ? readReport(options.language) : options.report;
  return async (row) => {
    const entry = aiEntryFor(report, row.code, row.sha256);
    if (!entry) return null;
    const file = upscaledFile(options.language, entry.file.sha256, options.cacheDir);
    const cached = existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
    const body = cached && sha256(cached) === entry.file.sha256 ? cached : await options.mirror(entry.file.sha256);
    if (!body || sha256(body) !== entry.file.sha256) {
      options.log.warn(`${row.code}: the upscaled picture ${entry.file.sha256} is neither cached nor in the mirror; the original is used`);
      return null;
    }
    if (body !== cached) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body);
    }
    return body;
  };
}

const rowsOf = (language: LanguageSource): LanguageFile[] => {
  const raw = languageRawPath(language);
  return existsSync(raw) ? (JSON.parse(readFileSync(raw, "utf8")) as { files: LanguageFile[] }).files : [];
};

/** Writes src/screens/images/language/es.ts and de.ts under `root`, each with the rows it is given. */
export function writeLists(root: string, rows: Record<LanguageSource, readonly PreparedFile[]>): void {
  for (const language of LANGUAGES) writeFileSync(path.join(root, "src/screens/images/language", language.file), listSource(language, rows[language.language]));
}

/** The empty rows of both languages. */
export const noRows = (): Record<LanguageSource, PreparedFile[]> => ({ spanish: [], german: [] });

/** The local step: prepares each language's pinned originals (files under `preparedDir`) and returns their rows. */
export async function prepareAll(options: { preparedDir: string; cacheDir?: (language: LanguageSource) => string; mirror: PrepareOptions["mirror"]; get: PrepareOptions["get"]; rowsOf?: typeof rowsOf; log: PrepareOptions["log"] }): Promise<Record<LanguageSource, PreparedFile[]>> {
  const result = noRows();
  for (const language of LANGUAGES) {
    result[language.language] = await prepareLanguage({ language: language.language, rows: (options.rowsOf ?? rowsOf)(language.language), cacheDir: (options.cacheDir ?? languageCacheDir)(language.language), preparedDir: options.preparedDir, mirror: options.mirror, get: options.get, log: options.log, upscaled: upscaledReader({ language: language.language, mirror: options.mirror, log: options.log }) });
  }
  return result;
}

/** Reads the rows of a language's manifest in the production language bucket: null when it holds none (never pushed, or no bucket); throws on any other answer. */
export type ManifestReader = (code: LanguageCode) => Promise<PreparedFile[] | null>;

/**
 * The release's rows: each language's manifest. `read` null (no Cloudflare secrets) or a language with no manifest leaves that list empty with one warning, so the release goes on exactly as without
 * the feature; a failing read throws, never a silent empty list (as the fan-made store does).
 */
export async function manifestRows(options: { read: ManifestReader | null; bucket: string; log: Pick<Log, "info" | "warn"> }): Promise<Record<LanguageSource, PreparedFile[]>> {
  const result = noRows();
  if (!options.read) {
    options.log.warn("the Cloudflare variables are not set, so no Spanish or German picture is listed: set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, and run pnpm webapp language push --target production first");
    return result;
  }
  const lacking: string[] = [];
  for (const language of LANGUAGES) {
    const rows = await options.read(language.code);
    if (rows) result[language.language] = rows;
    else lacking.push(`${options.bucket}/${language.code}/files.json`);
  }
  if (lacking.length > 0) options.log.warn(`${lacking.join(" and ")} ${lacking.length === 1 ? "is" : "are"} not there, so that language is not offered: run pnpm assets language, then pnpm webapp language push --target production`);
  for (const language of LANGUAGES) options.log.info(`${result[language.language].length} ${language.language} picture${result[language.language].length === 1 ? "" : "s"} listed for download`);
  return result;
}

/** What a run writes: nothing (the empty lists), the release's rows from the bucket's manifests, or the rows of a local preparation. */
export type Mode = { kind: "empty" } | { kind: "release"; read: ManifestReader | null; bucket: string } | { kind: "prepare" };

/** The pack's step, run by pack-scans.ts (empty, or release when `PACK_LANGUAGE` asks) and by `pnpm assets language` (prepare). */
export async function runLanguagePack(mode: Mode, log: Log): Promise<void> {
  const rows =
    mode.kind === "empty"
      ? noRows()
      : mode.kind === "release"
        ? await manifestRows({ read: mode.read, bucket: mode.bucket, log })
        : await prepareAll({ preparedDir: PREPARED_DIR, mirror: mirrorReader(mirrorFromEnv(), log), get: (url) => politeGet(url, log), log });
  writeLists(ROOT, rows);
  if (mode.kind === "prepare") log.notice("the lists are written for this checkout only (never commit es.ts or de.ts): next pnpm webapp language push --target test|production, which writes the manifests a release lists from");
}

if (isDirectRun(import.meta.url)) {
  runPack("pack-language", "language pictures not prepared", (log) => runLanguagePack({ kind: "prepare" }, log));
}
