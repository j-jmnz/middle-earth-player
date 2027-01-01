import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import sharp from "sharp";

import { parseArgs } from "../../cli-args.ts";
import { loadCards } from "../../data/load-cards.ts";
import { keyOf, languageCacheDir, languageRawPath, politeGet, readHdRows, type LanguageFile } from "../../data/sources/language-pictures.ts";
import { sha256 } from "../../data/sources/fetch.ts";
import { MODEL_FILE, SPANISH_DATA_FILE, type ToolSources } from "../../data/sources/upscale.ts";
import { mirrorFromEnv, mirrorReader } from "../../data/mirror/client.ts";
import { duration, isDirectRun, runScript, type Log } from "../../log.ts";
import { loadOriginal } from "../pack-language.ts";
import { UPSCALED_CACHE_DIR } from "../../data/paths.ts";
import { modelPath, openSession } from "./onnx.ts";
import { openTitleReader, type TitleReader } from "./ocr.ts";
import { CHECK_VERSION, entryKey, readReport, upscaledDir, upscaledFile, writeReport, type UpscaledEntry, type UpscaledReport } from "./report.ts";
import { SCALE, upscaleRgb, type TileSession } from "./tiling.ts";
import { bandOf, bestReading, choosePicture, type Band } from "./title.ts";

// `pnpm assets upscale spanish [--codes a,b]` (docs/development.md, Fan-made pictures in a build). Each Spanish original is flattened on black, upscaled by the model and reduced to PREPARED_SIDE on its long side as a lossless WebP;
// the title band of that picture and of the plain resize of the original are read by OCR and held against the card's Spanish name, and the picture is kept only when its title passes (title.ts). A card's work is cached by the original's
// SHA-256 in `.cache/language-upscaled/<language>/`, so a rerun or a restart skips the cards done. The choices are written to data/raw/<language>/upscaled.json.

export const PREPARED_SIDE = 1200;
/** An original this large on its long side (a third of the Nightmare scans) is kept as it is: the upscale would gain next to nothing and take several times as long. */
export const LARGE_SIDE = 1000;
const USAGE = "Usage: pnpm assets upscale spanish [--codes <code,code,...>]";

/** What a card's work leaves in the cache: the upscaled picture's hash and size, and the OCR readings of both pictures' title bands (null when its type has no band). */
export type CardWork = { version: number; original: string; ai: { sha256: string; size: number; width: number; height: number }; band: Band | null; aiReads: string[] | null; plainReads: string[] | null };

/** An original flattened on black, upscaled and reduced to at most PREPARED_SIDE on its long side, as a lossless WebP. */
export async function upscalePicture(body: Uint8Array, session: TileSession, onTile?: (done: number, total: number) => void): Promise<{ image: Uint8Array; width: number; height: number }> {
  const { data, info } = await sharp(body).flatten({ background: "#000000" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const big = await upscaleRgb(new Uint8Array(data), info.width, info.height, session, onTile);
  const image = new Uint8Array(await sharp(big, { raw: { width: info.width * SCALE, height: info.height * SCALE, channels: 3 } }).resize({ width: PREPARED_SIDE, height: PREPARED_SIDE, fit: "inside", withoutEnlargement: true }).webp({ lossless: true }).toBuffer());
  const meta = await sharp(image).metadata();
  return { image, width: meta.width ?? 0, height: meta.height ?? 0 };
}

/** The plain resize of an original to the size of its upscaled picture, as the PNG the OCR reads. */
export async function plainPicture(body: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  return new Uint8Array(await sharp(body).flatten({ background: "#000000" }).resize({ width, height, fit: "fill" }).png().toBuffer());
}

export type RunOptions = { rows: readonly LanguageFile[]; types: ReadonlyMap<string, string>; loadOriginal: (row: LanguageFile) => Promise<Uint8Array>; session: () => Promise<TileSession>; reader: () => Promise<TitleReader>; cacheDir: string; language: string; log: Pick<Log, "info" | "warn" | "debug"> };

const workPath = (options: Pick<RunOptions, "cacheDir" | "language">, original: string): string => path.join(upscaledDir(options.language, options.cacheDir), `${original}.json`);

const entryStart = (row: LanguageFile) => ({ code: row.code, ...(row.side === "B" ? { side: "B" as const } : {}), original: row.sha256 });
const originalFile = (row: LanguageFile): UpscaledEntry["file"] => ({ sha256: row.sha256, size: row.size, width: row.width, height: row.height, type: row.type });

/** The entry of an original that is large already. */
const largeEntry = (row: LanguageFile): UpscaledEntry => ({ ...entryStart(row), chosen: "plain", reason: "the scan is large already", name: row.name ?? null, aiDistance: null, plainDistance: null, aiRead: null, plainRead: null, file: originalFile(row) });

/** The choice of a card from its cached work and its name. */
export function entryOf(row: LanguageFile, work: CardWork): UpscaledEntry {
  const ai = bestReading(work.aiReads ?? [], row.name ?? "");
  const plain = bestReading(work.plainReads ?? [], row.name ?? "");
  const choice = choosePicture(row.name, work.aiReads && work.plainReads ? { ai: ai.text, plain: plain.text } : null);
  return {
    ...entryStart(row),
    chosen: choice.chosen,
    reason: choice.reason,
    name: row.name ?? null,
    aiDistance: choice.aiDistance,
    plainDistance: choice.plainDistance,
    aiRead: work.aiReads ? ai.text : null,
    plainRead: work.plainReads ? plain.text : null,
    file: choice.chosen === "ai" ? { ...work.ai, type: "webp" } : originalFile(row),
  };
}

/** Runs the cards: a card with its work cached is not upscaled again. Returns each card's entry and the seconds it took (0 when cached). */
export async function upscaleCards(options: RunOptions): Promise<{ entry: UpscaledEntry; seconds: number }[]> {
  const out: { entry: UpscaledEntry; seconds: number }[] = [];
  let session: TileSession | null = null;
  let reader: TitleReader | null = null;
  mkdirSync(upscaledDir(options.language, options.cacheDir), { recursive: true });
  try {
    for (const row of options.rows) {
      if (Math.max(row.width, row.height) >= LARGE_SIDE) {
        out.push({ entry: largeEntry(row), seconds: 0 });
        continue;
      }
      const band = bandOf(options.types.get(row.code) ?? "") ?? null;
      const cached = workPath(options, row.sha256);
      let work: CardWork | null = null;
      if (existsSync(cached)) {
        const found = JSON.parse(readFileSync(cached, "utf8")) as CardWork;
        // The readings hold for the band they were read in: an original that moved to a card of another type is read again.
        if (found.version === CHECK_VERSION && isDeepStrictEqual(found.band, band) && existsSync(upscaledFile(options.language, found.ai.sha256, options.cacheDir))) work = found;
      }
      let seconds = 0;
      if (!work) {
        const begin = performance.now();
        const body = await options.loadOriginal(row);
        const done = await upscalePicture(body, (session ??= await options.session()), (tile, total) => {
          if (tile % 50 === 0) options.log.debug(`${keyOf(row)}: tile ${tile} of ${total}`);
        });
        const hash = sha256(done.image);
        writeFileSync(upscaledFile(options.language, hash, options.cacheDir), done.image);
        let aiReads: string[] | null = null;
        let plainReads: string[] | null = null;
        if (band) {
          reader ??= await options.reader();
          aiReads = await reader.read(await sharp(done.image).png().toBuffer(), done.width, done.height, band);
          plainReads = await reader.read(await plainPicture(body, done.width, done.height), done.width, done.height, band);
        }
        work = { version: CHECK_VERSION, original: row.sha256, ai: { sha256: hash, size: done.image.byteLength, width: done.width, height: done.height }, band, aiReads, plainReads };
        writeFileSync(cached, `${JSON.stringify(work)}\n`);
        seconds = (performance.now() - begin) / 1000;
      }
      const entry = entryOf(row, work);
      options.log.info(`${keyOf(row)} ${entry.chosen}${seconds > 0 ? ` (${duration(seconds * 1000)})` : " (cached)"}: ${JSON.stringify(entry.name)} ai ${JSON.stringify(entry.aiRead)} [${entry.aiDistance}] plain ${JSON.stringify(entry.plainRead)} [${entry.plainDistance}]; ${entry.reason}`);
      out.push({ entry, seconds });
    }
  } finally {
    await reader?.close();
  }
  return out;
}

/** The originals to upscale: a picture a player's larger scan replaces (`pnpm data sync spanish-hd`) is prepared from that scan, so its small original is left out. */
export function withoutHd(rows: readonly LanguageFile[], scans: readonly Pick<LanguageFile, "code" | "side">[]): LanguageFile[] {
  const hd = new Set(scans.map(keyOf));
  return rows.filter((row) => !hd.has(keyOf(row)));
}

/** The report with `entries` merged over the earlier one by code and side (a picture not run keeps its entry). */
export function mergeReport(before: UpscaledReport | null, entries: readonly UpscaledEntry[]): UpscaledReport {
  const byKey = new Map((before?.files ?? []).map((entry) => [entryKey(entry), entry]));
  for (const entry of entries) byKey.set(entryKey(entry), entry);
  return { version: CHECK_VERSION, model: MODEL_FILE.sha256, ocrData: SPANISH_DATA_FILE.sha256, files: [...byKey.values()] };
}

async function main(log: Log): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2), USAGE, { spaced: ["codes"] });
  if (parsed.help) return void log.info(USAGE);
  const [language, ...extra] = parsed.positional;
  if (language !== "spanish" || extra.length > 0) throw new Error(USAGE);
  const wanted = parsed.flags.get("codes")?.split(",").map((code) => code.trim()).filter(Boolean);
  const all = (JSON.parse(readFileSync(languageRawPath("spanish"), "utf8")) as { files: LanguageFile[] }).files;
  const unknown = wanted?.find((code) => !all.some((row) => row.code === code));
  if (unknown !== undefined) throw new Error(`no Spanish original for ${unknown}`);
  // A code names both sides of its card.
  const rows = withoutHd(wanted ? wanted.flatMap((code) => all.filter((row) => row.code === code)) : all, readHdRows());
  const types = new Map(loadCards().map((card) => [card.code, card.type]));
  const mirror = mirrorReader(mirrorFromEnv(), log);
  const tools: ToolSources = { mirror };
  const cacheDir = languageCacheDir("spanish");
  const results = await upscaleCards({
    rows,
    types,
    language: "spanish",
    cacheDir: UPSCALED_CACHE_DIR,
    log,
    loadOriginal: (row) => loadOriginal(row, { language: "spanish", rows, cacheDir, preparedDir: "", mirror, get: (url) => politeGet(url, log), log }),
    session: async () => openSession(await modelPath(log, tools)),
    reader: () => openTitleReader(log, tools),
  });
  writeReport("spanish", mergeReport(readReport("spanish"), results.map((item) => item.entry)));
  const timed = results.filter((item) => item.seconds > 0);
  const kept = results.filter((item) => item.entry.chosen === "ai").length;
  log.notice(`${results.length} cards: ${kept} upscaled, ${results.length - kept} plain${timed.length > 0 ? `; ${(timed.reduce((sum, item) => sum + item.seconds, 0) / timed.length).toFixed(1)} s a card upscaled` : ""}; written to data/raw/spanish/upscaled.json`);
}

if (isDirectRun(import.meta.url)) void runScript("upscale", main);
