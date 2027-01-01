import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PICTURE_CACHE_DIR, RAW_DIR } from "../paths.ts";
import { bytes, type Log } from "../../log.ts";
import { combinedPin, sha256, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";

// What the Spanish and German card-picture adapters share (docs/architecture.md, Language pictures on every platform). Unlike the
// Italian pictures, the project keeps its own copy of each file: it is cached in `.cache/pictures-<language>` under `<code>.<type>`, pinned in data/sources.json like any
// picture (a side B under `<code>.B.<type>`) and held in the asset mirror (pnpm data mirror push spanish german), but for A Long-extended Party's Spanish ones (alep-spanish.ts), which the mirror skips. The rows are written to data/raw/<language>/files.json.

export type LanguageSource = "spanish" | "german";
/** A source that writes rows of language pictures: a language's own, A Long-extended Party's Spanish one, or a player's larger Spanish scans. */
export type LanguageRowsSource = LanguageSource | "alep-spanish" | "spanish-hd";
export type ImageType = "png" | "jpeg" | "webp";

/** One picture a sync kept: the card code, the side, where it came from, its hash, size, pixels and real type (sniffed from the bytes, never taken from the file name) and, when the site lists it, the card's name in that language (Spanish only: the upscale's title check reads it). */
export type LanguageFile = { code: string; side: "A" | "B"; url: string; sha256: string; size: number; width: number; height: number; type: ImageType; name?: string; from?: "spanish-hd"; /** Degrees clockwise the preparation turns the original by (`TURNED`, spanish-hd.ts); `width` and `height` stay the original's. */ turn?: 90 };

/** A row of data/raw/spanish-hd/files.json (spanish-hd.ts): no address, but the name the file was delivered under. */
export type HdFile = Pick<LanguageFile, "code" | "side" | "sha256" | "size" | "width" | "height" | "type" | "turn"> & { file: string };

/** The cache folder of a language's originals, a sibling of `.cache/pictures`. */
export const languageCacheDir = (language: LanguageSource): string => path.join(path.dirname(PICTURE_CACHE_DIR), `pictures-${language}`);

/** The cache folder of the larger Spanish scans (spanish-hd.ts). */
export const hdCacheDir = (): string => path.join(path.dirname(PICTURE_CACHE_DIR), "pictures-spanish-hd");

/** The key a picture has in the lists and the image store: `<code>` for side A, `<code>.B` for side B. */
export const keyOf = (row: Pick<LanguageFile, "code" | "side">): string => (row.side === "B" ? `${row.code}.B` : row.code);

/** The path a kept file has in data/sources.json: `pictures-<language>/<key>.<type>`. */
export const languagePinPath = (language: LanguageSource | "spanish-hd", file: Pick<LanguageFile, "code" | "side" | "type">): string => `pictures-${language}/${keyOf(file)}.${file.type === "jpeg" ? "jpg" : file.type}`;

export class NotAnImageError extends Error {}

/** The real type and pixel size of an image body from its magic bytes (PNG, JPEG, WebP lossy, lossless or extended); throws NotAnImageError on anything else. A `.jpg` name says nothing: the German files are WebP. */
export function sniffImage(body: Uint8Array): { type: ImageType; width: number; height: number } {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  const ascii = (at: number, length: number) => String.fromCharCode(...body.subarray(at, at + length));
  if (body.length >= 24 && ascii(1, 3) === "PNG" && body[0] === 0x89) return { type: "png", width: view.getUint32(16), height: view.getUint32(20) };
  if (body.length >= 4 && view.getUint16(0) === 0xffd8) {
    let at = 2;
    while (at + 9 < body.length && body[at] === 0xff) {
      const marker = body[at + 1] ?? 0;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { type: "jpeg", height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
      at += 2 + view.getUint16(at + 2);
    }
    throw new NotAnImageError("a JPEG with no frame header");
  }
  if (body.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const chunk = ascii(12, 4);
    if (chunk === "VP8 ") return { type: "webp", width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L" && body[20] === 0x2f) {
      const [b1, b2, b3, b4] = [body[21] ?? 0, body[22] ?? 0, body[23] ?? 0, body[24] ?? 0];
      return { type: "webp", width: 1 + (b1 | ((b2 & 0x3f) << 8)), height: 1 + ((b2 >> 6) | (b3 << 2) | ((b4 & 0xf) << 10)) };
    }
    if (chunk === "VP8X") return { type: "webp", width: 1 + (body[24] ?? 0) + ((body[25] ?? 0) << 8) + ((body[26] ?? 0) << 16), height: 1 + (body[27] ?? 0) + ((body[28] ?? 0) << 8) + ((body[29] ?? 0) << 16) };
  }
  throw new NotAnImageError("not a PNG, JPEG or WebP image");
}

/** The row of a fetched body; throws NotAnImageError when the body is not an image. */
export function languageRow(card: { code: string; side?: "A" | "B"; url: string }, body: Uint8Array): LanguageFile {
  const image = sniffImage(body);
  return { code: card.code, side: card.side ?? "A", url: card.url, sha256: sha256(body), size: body.byteLength, width: image.width, height: image.height, type: image.type };
}

/** The text of data/raw/<language>/files.json: the rows sorted by code and side. */
export const renderLanguageRaw = (rows: readonly LanguageFile[]): string => `${JSON.stringify({ files: [...rows].sort((a, b) => a.code.localeCompare(b.code) || a.side.localeCompare(b.side)) }, null, 2)}\n`;

/** The GET of the two adapters: a generic User-Agent (no personal data), a status the caller reads (a 404 is "not held", not an error) and one wait-and-retry for a 429 or a 5xx. */
export async function politeGet(url: string, log: Log, send: typeof fetch = fetch, wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))): Promise<{ status: number; body: Uint8Array }> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await send(url, { headers: { "user-agent": "ringsplayer-data-sync/1.0" }, signal: AbortSignal.timeout(120_000) });
      if ((response.status === 429 || response.status >= 500) && attempt < 3) {
        log.warn(`GET ${url} answered ${response.status}; trying again`);
        await wait(2_000 * 2 ** attempt);
        continue;
      }
      const body = new Uint8Array(await response.arrayBuffer());
      log.debug(`GET ${url} ${response.status}, ${bytes(body.byteLength)}`);
      return { status: response.status, body };
    } catch (error) {
      if (attempt >= 3) throw new Error(`GET ${url} failed`, { cause: error });
      await wait(2_000 * 2 ** attempt);
    }
  }
}

/** Runs `work` on each item, a few at a time. */
export async function eachAtOnce<T>(items: readonly T[], concurrency: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < items.length) {
        const item = items[next++];
        if (item !== undefined) await work(item);
      }
    }),
  );
}

/** Writes the originals into the language's cache folder (the folder is cleared of nothing: a file is named by its code, side and type). Returns the pins. */
export function keepOriginals(language: LanguageSource, kept: readonly { row: LanguageFile; body: Uint8Array }[], dir: string = languageCacheDir(language)): SourceFile[] {
  mkdirSync(dir, { recursive: true });
  return kept.map(({ row, body }) => {
    writeFileSync(path.join(dir, path.basename(languagePinPath(language, row))), body);
    return { path: languagePinPath(language, row), url: row.url, sha256: row.sha256, bytes: row.size };
  });
}

/** The record of a source: data/raw/<source>/files.json plus a pin for each original. */
export function languageRecord(source: LanguageRowsSource, site: string, rows: readonly LanguageFile[], originals: readonly SourceFile[]): SourceRecord {
  const raw = writeRaw(`${source}/files.json`, site, renderLanguageRaw(rows));
  const files = [raw, ...[...originals].sort((a, b) => a.path.localeCompare(b.path))];
  return { id: source, site, pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}

export const languageRawPath = (source: LanguageRowsSource): string => path.join(RAW_DIR, source, "files.json");

/** The rows a sync wrote for a source, or none before its first. */
export function readLanguageRows<Row = LanguageFile>(source: LanguageRowsSource): Row[] {
  const raw = languageRawPath(source);
  return existsSync(raw) ? (JSON.parse(readFileSync(raw, "utf8")) as { files: Row[] }).files : [];
}

/** The rows of the larger Spanish scans, or none before their first sync. */
export const readHdRows = (): HdFile[] => readLanguageRows<HdFile>("spanish-hd");
