// The Spanish and German pictures (docs/architecture.md, Language pictures on every platform; docs/development.md, Fan-made pictures in a build). Two steps share this file.
// `pnpm assets language` is the local step before a push: each original that `pnpm data sync spanish german alep-spanish` pinned is scaled to the English pictures' size and format (at most MAX_SIDE on the long
// side, JPEG, alpha flattened onto black) and kept under its own SHA-256 in `.cache/language-prepared/<language>/<sha256>`, the folder `pnpm webapp language push` reads, and the rows (key, SHA-256,
// size, pixels of the prepared file) are written to src/screens/images/language/es.ts and de.ts. A release's pack (`PACK_LANGUAGE=1`) prepares nothing: it reads each language's manifest from the
// production language bucket (the rows the push wrote last, scripts/webapp/language-data.ts) and writes those rows, so a release lists only a picture the bucket holds. No manifest, or no Cloudflare
// secrets, leaves the list empty with one warning. A plain pack writes the empty lists and reads no file and makes no request. No build bundles a language picture. An original the cache lacks comes
// from the asset mirror, then its source URL, checked against its pin. A player's larger Spanish scan (`pnpm data sync spanish-hd`) takes the place of the site's picture of the same card and side; it has
// no URL, so the cache or the mirror holds it. `--only <source>` and `--codes <code,...>` prepare only those pictures and keep every other row of the production manifest. A Spanish card whose title passed the upscale's check (`pnpm assets upscale spanish`) is prepared from the upscaled picture. A German photo is not straightened or cut. Preparing is deterministic for an original and a pinned sharp version.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import type { LanguageCode } from "../../webapp/language.ts";
import { LANGUAGE_BUCKETS } from "../webapp/deploy-config.ts";
import { releaseManifests } from "../webapp/language-data.ts";
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import { mirrorFromEnv, mirrorReader } from "../data/mirror/client.ts";
import { ROOT } from "../data/paths.ts";
import { fetchAtPin, sha256 } from "../data/sources/fetch.ts";
import { eachAtOnce, hdCacheDir, keyOf, languageCacheDir, languagePinPath, politeGet, readHdRows, readLanguageRows, type HdFile, type LanguageFile, type LanguageSource } from "../data/sources/language-pictures.ts";
import { bytes, isDirectRun, runPack, type Log } from "../log.ts";
import { languageArguments, preparePartial, type Only, type PreparedFrom } from "./pack-language-partial.ts";
import { aiEntryFor, readReport, upscaledFile } from "./upscale/report.ts";

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_LANGUAGE";

/** The prepared picture's long side, the English pictures' (pack-scans.ts, `MAX_SIDE`; the test holds the two equal). */
export const PREPARED_SIDE = 1200;

/** Where the prepared files wait for the push: `<dir>/<language>/<sha256>`. */
export const PREPARED_DIR = path.join(ROOT, ".cache", "language-prepared");

/** Where a partial preparation says which production manifests its lists were made from; the push reads it. No other run leaves one. */
export const PARTIAL_FILE = path.join(PREPARED_DIR, "partial.json");

/** Writes the record of a partial preparation, or with null takes an earlier one away. */
export function writePreparedFrom(from: PreparedFrom | null, file: string = PARTIAL_FILE): void {
  if (!from) return void rmSync(file, { force: true });
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(from)}\n`);
}

export const readPreparedFrom = (file: string = PARTIAL_FILE): PreparedFrom | null => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as PreparedFrom) : null);

const AT_ONCE = 4;

export type Language = { language: LanguageSource; code: LanguageCode; exportName: string; file: string };
export const LANGUAGES: readonly Language[] = [
  { language: "spanish", code: "es", exportName: "SPANISH_FILES", file: "es.ts" },
  { language: "german", code: "de", exportName: "GERMAN_FILES", file: "de.ts" },
];

/** An original scaled to PREPARED_SIDE on its long side (never enlarged) as a JPEG, the English pictures' format; metadata is dropped and the picture is not cut. It is turned only by `turn` degrees clockwise, for an original that lies on its side (`TURNED`, spanish-hd.ts). A transparent corner is flattened onto black, the colour of the English pictures' frame. */
export async function prepareOriginal(body: Uint8Array, turn?: 90): Promise<Uint8Array> {
  const image = turn === undefined ? sharp(body) : sharp(body).rotate(turn);
  return new Uint8Array(await image.flatten({ background: "#000000" }).resize({ width: PREPARED_SIDE, height: PREPARED_SIDE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85, mozjpeg: true }).toBuffer());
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
  /** The cache folder of a player's larger scans; `.cache/pictures-spanish-hd` unless named. */
  hdDir?: string;
  /** The upscaled picture to prepare in place of a row's original, or null (none made, or none held at its pin). */
  upscaled?: (row: LanguageFile) => Promise<Uint8Array | null>;
};

/** The original of a row: the cache at its pin, else the asset mirror, else its source URL, each checked against the pin and kept in the cache. */
export async function loadOriginal(row: LanguageFile, options: PrepareOptions): Promise<Uint8Array> {
  const dir = row.from === "spanish-hd" ? (options.hdDir ?? hdCacheDir()) : options.cacheDir;
  const cached = path.join(dir, path.basename(languagePinPath(options.language, row)));
  if (existsSync(cached)) {
    const body = new Uint8Array(readFileSync(cached));
    if (sha256(body) === row.sha256) return body;
  }
  let body = await options.mirror(row.sha256);
  if (!body && row.url === "") throw new Error(`${keyOf(row)}: the scan is neither in ${dir} nor in the asset mirror, and it has no URL: pnpm data mirror pull spanish-hd, or pnpm data sync spanish-hd --from <delivery>`);
  if (!body) {
    const fetched = await fetchAtPin(row.url, row.sha256, async (url) => {
      const answer = await options.get(url);
      if (answer.status !== 200) throw new Error(`GET ${url} answered ${answer.status}`);
      return answer.body;
    }, options.log as Log, options.retryWaitsMs);
    if (fetched.hash !== row.sha256) throw new Error(`${row.url} has sha256 ${fetched.hash}, pinned ${row.sha256}. Sync its source again (pnpm data sync spanish, german or alep-spanish) and check the change.`);
    body = fetched.body;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(cached, body);
  return body;
}

/** Prepares every row's original, writes each prepared file under its SHA-256 and returns the rows in key order. A failure of any file throws, never a shorter list. */
export async function prepareLanguage(options: PrepareOptions): Promise<PreparedFile[]> {
  const out = path.join(options.preparedDir, options.language);
  mkdirSync(out, { recursive: true });
  const prepared: PreparedFile[] = [];
  await eachAtOnce(options.rows, AT_ONCE, async (row) => {
    const picture = await prepareOriginal((await options.upscaled?.(row)) ?? (await loadOriginal(row, options)), row.turn);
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
export function upscaledReader(options: { language: LanguageSource; mirror: PrepareOptions["mirror"]; log: Pick<Log, "warn">; cacheDir?: string; report?: ReturnType<typeof readReport>; required?: boolean }): PrepareOptions["upscaled"] {
  if (options.language !== "spanish") return undefined;
  const report = options.report === undefined ? readReport(options.language) : options.report;
  return async (row) => {
    const entry = aiEntryFor(report, row);
    if (!entry) return null;
    const file = upscaledFile(options.language, entry.file.sha256, options.cacheDir);
    const cached = existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
    const body = cached && sha256(cached) === entry.file.sha256 ? cached : await options.mirror(entry.file.sha256);
    if (!body || sha256(body) !== entry.file.sha256) {
      const lacks = `${keyOf(row)}: the upscaled picture ${entry.file.sha256} is neither cached nor in the mirror`;
      // A partial preparation's rows go over the bucket's: the small original must not replace the upscaled picture there.
      if (options.required) throw new Error(`${lacks}; set the mirror variables, or leave this card out of --only and --codes`);
      options.log.warn(`${lacks}; the original is used`);
      return null;
    }
    if (body !== cached) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body);
    }
    return body;
  };
}

/** `rows` with each of a player's larger scans in the place of the row of the same card and side, and the scans of cards it had no row for after them. */
export function preferHd(rows: readonly LanguageFile[], scans: readonly HdFile[]): LanguageFile[] {
  const hd = new Map<string, LanguageFile>(scans.map(({ file: _file, ...scan }) => [keyOf(scan), { ...scan, url: "", from: "spanish-hd" }]));
  const out = rows.map((row) => {
    const scan = hd.get(keyOf(row));
    hd.delete(keyOf(row));
    return scan ?? row;
  });
  return [...out, ...hd.values()];
}

/** The originals of a language: the official cards', and for Spanish A Long-extended Party's own too (`pnpm data sync alep-spanish`), each card and side from a player's larger scan where there is one (`pnpm data sync spanish-hd`). */
export const rowsOf = (language: LanguageSource): LanguageFile[] => (language === "spanish" ? preferHd([...readLanguageRows("spanish"), ...readLanguageRows("alep-spanish")], readHdRows()) : readLanguageRows(language));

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

/** What a run writes: nothing (the empty lists), the release's rows from the bucket's manifests, the rows of a local preparation, or a partial one over the manifests. */
export type Mode = { kind: "empty" } | { kind: "release"; read: ManifestReader | null; bucket: string } | { kind: "prepare" } | { kind: "partial"; only: Only; read: ManifestReader | null; bucket: string };

/** The pack's step, run by pack-scans.ts (empty, or release when `PACK_LANGUAGE` asks) and by `pnpm assets language` (prepare). */
export async function runLanguagePack(mode: Mode, log: Log): Promise<void> {
  const { rows, from } =
    mode.kind === "empty"
      ? { rows: noRows(), from: null }
      : mode.kind === "release"
        ? { rows: await manifestRows({ read: mode.read, bucket: mode.bucket, log }), from: null }
        : await prepareHere(mode, log);
  writeLists(ROOT, rows);
  writePreparedFrom(from);
  if (mode.kind === "prepare" || mode.kind === "partial") log.notice("the lists are written for this checkout only (never commit es.ts or de.ts): next pnpm webapp language push --target test|production, which writes the manifests a release lists from");
}

/** The preparation of a partial run's rows: as a full one, but an upscaled picture it cannot get stops it. */
export function preparePartly(options: Pick<PrepareOptions, "preparedDir" | "mirror" | "get" | "log"> & { cacheDir?: (language: LanguageSource) => string; upscaledDir?: string; report?: ReturnType<typeof readReport> }) {
  return (language: LanguageSource, rows: readonly LanguageFile[]): Promise<PreparedFile[]> => {
    const upscaled = upscaledReader({ language, mirror: options.mirror, log: options.log, required: true, ...(options.upscaledDir === undefined ? {} : { cacheDir: options.upscaledDir }), ...(options.report === undefined ? {} : { report: options.report }) });
    return prepareLanguage({ language, rows, cacheDir: (options.cacheDir ?? languageCacheDir)(language), preparedDir: options.preparedDir, mirror: options.mirror, get: options.get, log: options.log, upscaled });
  };
}

// A local preparation on this machine's files and the asset mirror: every picture, or the ones a partial run names.
async function prepareHere(mode: { kind: "prepare" } | Extract<Mode, { kind: "partial" }>, log: Log): Promise<{ rows: Record<LanguageSource, PreparedFile[]>; from: PreparedFrom | null }> {
  const mirror = mirrorReader(mirrorFromEnv(), log);
  const get = (url: string) => politeGet(url, log);
  if (mode.kind === "prepare") return { rows: await prepareAll({ preparedDir: PREPARED_DIR, mirror, get, log }), from: null };
  return preparePartial({ only: mode.only, read: mode.read, bucket: mode.bucket, languages: LANGUAGES, rowsOf, empty: noRows(), prepare: preparePartly({ preparedDir: PREPARED_DIR, mirror, get, log }), log });
}

if (isDirectRun(import.meta.url)) {
  runPack("pack-language", "language pictures not prepared", (log) => {
    const only = languageArguments(process.argv.slice(2));
    return runLanguagePack(only ? { kind: "partial", only, read: releaseManifests(), bucket: LANGUAGE_BUCKETS.production } : { kind: "prepare" }, log);
  });
}
