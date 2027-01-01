import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { bytes, describeError, isDirectRun, runScript, type Log } from "../../log.ts";
import { DATA_DIR, PDF_CACHE_DIR, PICTURE_CACHE_DIR, MUSIC_CACHE_DIR, SCAN_CACHE_DIR, SOUND_CACHE_DIR, UPSCALED_CACHE_DIR, UPSCALE_CACHE_DIR } from "../paths.ts";
import { readReport, upscaledFile, type UpscaledReport } from "../../build/upscale/report.ts";
import { isDriveListing } from "../sources/jvzijp.ts";
import { hdCacheDir, languageCacheDir } from "../sources/language-pictures.ts";
import { fetchBytesRetrying, RETRY_WAITS_MS, sha256, type SourceFile, type SourceRecord } from "../sources/fetch.ts";
import { MIRROR_ENV, mirrorFromEnv, type Mirror } from "./client.ts";

// `pnpm data mirror push [--fetch]|pull [source...]` (docs/development.md, Asset mirror). push uploads every pinned file in
// .cache the bucket does not hold (--fetch downloads one .cache misses from its URL first, --strict fails when a file a pack needs is
// still not there, which a Drive folder's listing is not); pull fills .cache with every pinned file it lacks. Only the cached sources take part: data/raw
// is committed.

export type CacheDirs = { scans: string; pictures: string; pdf: string; sounds: string; music: string; "pictures-spanish": string; "pictures-spanish-hd": string; "pictures-german": string; upscale: string };

const HERE: CacheDirs = { scans: SCAN_CACHE_DIR, pictures: PICTURE_CACHE_DIR, pdf: PDF_CACHE_DIR, sounds: SOUND_CACHE_DIR, music: MUSIC_CACHE_DIR, "pictures-spanish": languageCacheDir("spanish"), "pictures-spanish-hd": hdCacheDir(), "pictures-german": languageCacheDir("german"), upscale: UPSCALE_CACHE_DIR };
const CONCURRENCY = 8;

/** Where a pin is cached: `.cache/<scans|pictures|pictures-spanish|pictures-spanish-hd|pictures-german|upscale|pdf>/<name>`, `.cache/audio/sfx/<name>` for a sound or `.cache/audio/music/<name>` for a music loop, or null for a file under data/raw. */
export function cachePathOf(file: SourceFile, dirs: CacheDirs): string | null {
  const folder = /^(scans|pictures|pictures-spanish|pictures-spanish-hd|pictures-german|upscale|pdf|sounds|music)\//.exec(file.path)?.[1] as keyof CacheDirs | undefined;
  return folder ? path.join(dirs[folder], path.basename(file.path)) : null;
}

/**
 * The cached pins of the named sources (every source when none is named), one per hash. A source with an origin (a fan-made one) is left out, named or not: the
 * mirror holds official files only, until the plan for fan-made content (docs/brief.md, Fan-made content) decides where a fan-made picture is downloaded from.
 */
export function cachedPins(sources: Partial<Record<string, SourceRecord>>, wanted: readonly string[], dirs: CacheDirs): { file: SourceFile; cached: string }[] {
  const unknown = wanted.filter((id) => !sources[id]);
  if (unknown.length > 0) throw new Error(`data/sources.json has no source ${unknown.join(", ")}; it has ${Object.keys(sources).join(", ")}`);
  const byHash = new Map<string, { file: SourceFile; cached: string }>();
  for (const [id, record] of Object.entries(sources)) {
    if (wanted.length > 0 && !wanted.includes(id)) continue;
    if (record?.origin !== undefined) continue;
    for (const file of record?.files ?? []) {
      const cached = cachePathOf(file, dirs);
      if (cached && !byHash.has(file.sha256)) byHash.set(file.sha256, { file, cached });
    }
  }
  return [...byHash.values()];
}

/** The upscaled Spanish pictures the report chose (`ai`), each held at `.cache/language-upscaled/spanish/<sha256>.webp`: made on a machine, so they have no URL and a push sends a file the cache holds. */
export function upscaledPins(report: UpscaledReport | null, cacheDir: string = UPSCALED_CACHE_DIR): { file: SourceFile; cached: string }[] {
  const seen = new Set<string>();
  const pins: { file: SourceFile; cached: string }[] = [];
  for (const entry of report?.files ?? []) {
    if (entry.chosen !== "ai" || seen.has(entry.file.sha256)) continue;
    seen.add(entry.file.sha256);
    pins.push({ file: { path: `language-upscaled/spanish/${entry.file.sha256}.webp`, url: "", sha256: entry.file.sha256, bytes: entry.file.size }, cached: upscaledFile("spanish", entry.file.sha256, cacheDir) });
  }
  return pins;
}

const atPin = (cached: string, hash: string): Uint8Array | null => {
  if (!existsSync(cached)) return null;
  const body = new Uint8Array(readFileSync(cached));
  return sha256(body) === hash ? body : null;
};

/**
 * Uploads every pin the bucket lacks from the cache at its pin. With `fetchSource` (`push --fetch`), a pin the cache misses is
 * fetched from its URL into the cache first, so the mirror gets the files no pack reads (a scan a picture stands in for). A
 * page rendered from a PDF has no URL to fetch: only a cached render at its pin is pushed. The same holds for a Drive folder's
 * listing (isDriveListing).
 */
export async function pushPins(
  mirror: Mirror,
  pins: readonly { file: SourceFile; cached: string }[],
  log: Log,
  options: { waits?: readonly number[]; fetchSource?: (url: string) => Promise<Uint8Array> } = {},
): Promise<{ pushed: number; held: number; absent: string[] }> {
  const waits = options.waits ?? RETRY_WAITS_MS;
  const held = await mirror.list();
  const todo = pins.filter((pin) => !held.has(pin.file.sha256));
  const absent: string[] = [];
  let pushed = 0;
  let sent = 0;
  const tick = log.progress(todo.length, "upload");
  await eachAtOnce(todo, async ({ file, cached }) => {
    const body = atPin(cached, file.sha256) ?? (await fromSource(file, cached, options.fetchSource, log));
    if (!body) {
      absent.push(file.path);
      tick(`${file.path} not in the cache at its pin`);
      return;
    }
    await retrying(() => mirror.put(file.sha256, body), waits, log, file.path);
    pushed += 1;
    sent += body.byteLength;
    tick(`${file.path} ${bytes(body.byteLength)}`);
  });
  absent.sort();
  log.info(`pushed ${pushed} file${pushed === 1 ? "" : "s"} (${bytes(sent)}) to ${mirror.name}; ${pins.length - todo.length} already there`);
  if (absent.length > 0) {
    // A page rendered from a PDF has no URL: it is pushed only from a render at its pin, and another poppler renders other bytes.
    const left = notPushed(pins, absent);
    const listed = new Set(pins.filter((pin) => isDriveListing(pin.file)).map((pin) => pin.file.path));
    const listings = absent.filter((name) => listed.has(name));
    const rendered = absent.filter((name) => !left.includes(name) && !listed.has(name));
    if (listings.length > 0) log.info(`${listings.join(", ")} not pushed and not needed: the saved list of a Drive folder, which no pack reads, is not in .cache at its pin`);
    // A sound, a music loop or a player's scan has no URL: only a machine that holds the file can push it.
    const urlless = new Set(pins.filter((pin) => !/^https?:/.test(pin.file.url)).map((pin) => pin.file.path));
    const alone = left.filter((name) => urlless.has(name));
    const fetchable = left.filter((name) => !urlless.has(name));
    if (rendered.length > 0) {
      log.info(`${rendered.length} PDF page${rendered.length === 1 ? "" : "s"} not pushed: this machine's render is not at the pin (another poppler version); a pack renders ${rendered.length === 1 ? "it" : "them"} from the mirrored PDF`);
      log.debug(rendered.join(", "));
    }
    if (alone.length > 0) {
      log.info(`${alone.length} pinned file${alone.length === 1 ? " has" : "s have"} no URL and ${alone.length === 1 ? "is" : "are"} not in .cache at ${alone.length === 1 ? "its" : "their"} pin, so not pushed (${byFolder(alone)}): push from a machine that has ${alone.length === 1 ? "it" : "them"}`);
      log.debug(alone.join(", "));
    }
    if (fetchable.length > 0) {
      const hint = options.fetchSource ? "its URL failed or answered other bytes, as the warnings above say; pnpm data sync moves a changed pin" : "pnpm data mirror push --fetch downloads them from their URLs first";
      log.info(`${fetchable.length} pinned file${fetchable.length === 1 ? " is" : "s are"} not in .cache at their pin, so not pushed (${hint})`);
      log.debug(fetchable.join(", "));
    }
  }
  return { pushed, held: pins.length - todo.length, absent };
}

/** Pin paths as a count for each folder with the first name, so a run that lacks hundreds still says which. */
const byFolder = (names: readonly string[]): string => {
  const folders = new Map<string, string[]>();
  for (const name of names) folders.set(path.dirname(name), [...(folders.get(path.dirname(name)) ?? []), path.basename(name)]);
  return [...folders].map(([folder, files]) => (files.length <= 3 ? `${folder}: ${files.join(", ")}` : `${folder}: ${files.length} files, ${files[0]} to ${files.at(-1)}`)).join("; ");
};

/** The files a push left out that a pack needs and cannot make again: every absent path but a page a pack renders from its mirrored PDF and a Drive folder's listing, which no pack reads. */
export function notPushed(pins: readonly { file: SourceFile }[], absent: readonly string[]): string[] {
  const spared = new Set(pins.filter((pin) => pin.file.url.includes("#page=") || isDriveListing(pin.file)).map((pin) => pin.file.path));
  return absent.filter((name) => !spared.has(name));
}

export async function pullPins(mirror: Mirror, pins: readonly { file: SourceFile; cached: string }[], log: Log): Promise<{ pulled: number; missing: string[] }> {
  const todo = pins.filter((pin) => atPin(pin.cached, pin.file.sha256) === null);
  const missing: string[] = [];
  let pulled = 0;
  let received = 0;
  const tick = log.progress(todo.length, "download");
  await eachAtOnce(todo, async ({ file, cached }) => {
    const body = await mirror.get(file.sha256);
    if (!body || sha256(body) !== file.sha256) {
      missing.push(file.path);
      tick(`${file.path} not in the mirror`);
      return;
    }
    mkdirSync(path.dirname(cached), { recursive: true });
    writeFileSync(cached, body);
    pulled += 1;
    received += body.byteLength;
    tick(`${file.path} ${bytes(body.byteLength)}`);
  });
  missing.sort();
  log.info(`pulled ${pulled} file${pulled === 1 ? "" : "s"} (${bytes(received)}) from ${mirror.name}; ${pins.length - todo.length} already cached`);
  if (missing.length > 0) {
    log.warn(`${missing.length} pinned file${missing.length === 1 ? " is" : "s are"} not in the mirror; pnpm data mirror push on a machine that has them adds them`);
    log.debug(missing.join(", "));
  }
  return { pulled, missing };
}

// The pin fetched from its URL and kept in the cache, or null for a rendered PDF page, a Drive folder's listing, a sound or a music
// loop (cut from the player's own files, it has no URL), a failed fetch or other bytes.
async function fromSource(file: SourceFile, cached: string, fetchSource: ((url: string) => Promise<Uint8Array>) | undefined, log: Log): Promise<Uint8Array | null> {
  if (!fetchSource || file.url.includes("#page=") || isDriveListing(file) || !/^https?:/.test(file.url)) return null;
  try {
    const body = await fetchSource(file.url);
    if (sha256(body) !== file.sha256) {
      log.warn(`${file.path}: ${file.url} has sha256 ${sha256(body)}, pinned ${file.sha256}; not pushed`);
      return null;
    }
    mkdirSync(path.dirname(cached), { recursive: true });
    writeFileSync(cached, body);
    return body;
  } catch (error) {
    log.warn(`${file.path}: ${describeError(error)}; not pushed`);
    return null;
  }
}

async function eachAtOnce<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const item = items[next++];
        if (item !== undefined) await work(item);
      }
    }),
  );
}

async function retrying(work: () => Promise<void>, waits: readonly number[], log: Log, what: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      const wait = waits[attempt];
      if (wait === undefined) throw error;
      log.warn(`${what}: ${describeError(error)}; trying again`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

if (isDirectRun(import.meta.url)) {
  void runScript("data:mirror", async (log) => {
    const [command, ...wanted] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
    if (command !== "push" && command !== "pull") throw new Error("Usage: pnpm data mirror push [--fetch] [--strict] | pull [source...]");
    const mirror = mirrorFromEnv();
    if (!mirror) throw new Error(`No asset mirror: set ${MIRROR_ENV.join(", ")} (docs/development.md, Asset mirror)`);
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Partial<Record<string, SourceRecord>> };
    const upscaled = wanted.length === 0 || wanted.includes("spanish") ? upscaledPins(readReport("spanish")) : [];
    const cached = cachedPins(sources, wanted, HERE);
    const pins = [...cached, ...upscaled.filter((pin) => !cached.some((other) => other.file.sha256 === pin.file.sha256))];
    const fetchSource = process.argv.includes("--fetch") ? (url: string) => fetchBytesRetrying(url, 120_000, log) : undefined;
    if (command === "pull") {
      await pullPins(mirror, pins, log);
      return;
    }
    const { absent } = await pushPins(mirror, pins, log, { fetchSource });
    // --strict (the mirror workflow): a pinned file the mirror still lacks fails the run, so it shows before a release needs it.
    const left = notPushed(pins, absent);
    if (process.argv.includes("--strict") && left.length > 0) {
      throw new Error(`${left.length} pinned file${left.length === 1 ? " is" : "s are"} not in the mirror: ${byFolder(left)}`);
    }
  });
}
