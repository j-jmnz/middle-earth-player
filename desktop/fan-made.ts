// The desktop app's fan-made pictures (docs/architecture.md, Fan-made pictures on the phone and the desktop): a folder in the profile, and the one request the policy permits (policy.ts, `isFanMadeUrl`). The page never
// asks the site: it asks this module through the preload, which downloads a picture to `<sha256>.part`, checks its SHA-256 and renames it to `<sha256>`; the app:// handler then serves the file at
// `/fan-made/<sha256>` (app-protocol.ts). A part file a closed app left is deleted when the folder is read. This is the twin of src/screens/images/fan-made/keep.ts (desktop/ imports nothing from src/).
// The official pictures of a build that downloads them are kept by the same store in a folder of their own (`pictures`), asked at their own address (`officialAddress`) and served at `/pictures/<sha256>`
// (docs/architecture.md, Official pictures on the phone and the desktop).
// The Italian pictures are kept by the same store in a folder of their own (`pictures-it`), asked at a path on the owner's bucket (`languageAddress`) and served at `/pictures-it/<sha256>`; the main process
// applies no CORS, so the bucket's answer for the page's origin is not needed. The Spanish and German pictures have a folder each (`pictures-es`, `pictures-de`), asked at the site (`siteAddress`) and served at
// `/pictures-<language>/<sha256>` (docs/architecture.md, Language pictures on every platform).
// Node-only over an injected `fetch`, so fan-made.test.ts runs it in a temporary folder.
import { createHash } from "node:crypto";
import { mkdir, open, readdir, rename, rm, stat, statfs, writeFile } from "node:fs/promises";
import path from "node:path";

import { fanMadeUrl, FAN_MADE_PATH, isFanMadeUrl, isLanguageUrl, isOfficialUrl, isPictureName, isSha256, isSiteLanguageUrl, languageUrl, LANGUAGE_PICTURES_PATH, officialUrl, PICTURES_PATH, SITE_LANGUAGES, siteLanguageUrl, sitePicturesPath, type SiteLanguage } from "./policy.ts";

/** Why a picture was not kept; the page words each (src/screens/images/fan-made/words.ts). */
export const FAILURES = ["offline", "missing", "damaged", "no-room", "failed"] as const;
export type Failure = (typeof FAILURES)[number];

/** The part of `fetch` this uses: a plain GET that never follows a redirect (a redirect would leave the permitted address) and ends when its signal does; the body is read as a stream. */
export type FetchLike = (url: string, init: { method: "GET"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number; body: ReadableStream<Uint8Array> | null }>;

/** The largest picture kept. A fan-made card is a few hundred kilobytes; a body past this is not one. */
export const MAX_BYTES = 32 * 1024 * 1024;

/** A download that has not finished by then is given up, so a stalled response never blocks Remove or Resume. */
export const TIMEOUT_MS = 120_000;

const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];

/** The media type of a picture's first bytes, or null for anything else. */
export function mediaTypeOf(head: Uint8Array): "image/png" | "image/jpeg" | null {
  if (PNG.every((byte, at) => head[at] === byte)) return "image/png";
  return JPEG.every((byte, at) => head[at] === byte) ? "image/jpeg" : null;
}

function hashAt(pathname: string, folder: string): string | null {
  if (!pathname.startsWith(folder)) return null;
  const hash = pathname.slice(folder.length);
  return isSha256(hash) ? hash : null;
}

/** The hash a request path names (`/fan-made/<sha256>`), or null for any other path. */
export const fanMadeHash = (pathname: string): string | null => hashAt(pathname, FAN_MADE_PATH);

/** The hash an official picture's request path names (`/pictures/<sha256>`), or null for any other path. */
export const officialHash = (pathname: string): string | null => hashAt(pathname, PICTURES_PATH);

/** The address a store asks for a hash, or null when it may not ask: `name` is what the page gave beside the hash (an official picture's file name on the site). */
export type Address = (sha256: string, name?: unknown) => string | null;

/** A fan-made picture's address is built from its hash alone, so it is always the permitted form; the check guards the one place that makes the request. */
export const fanMadeAddress: Address = (sha256) => {
  const url = fanMadeUrl(sha256);
  return isFanMadeUrl(new URL(url)) ? url : null;
};

/** An official picture's address is its file name on the site, which the page gives: only a name of the permitted form is asked, and the kept file is still checked against the hash. */
export const officialAddress: Address = (_sha256, name) => {
  if (typeof name !== "string" || !isPictureName(name)) return null;
  const url = officialUrl(name);
  return isOfficialUrl(new URL(url)) ? url : null;
};

/** The hash an Italian picture's request path names (`/pictures-it/<sha256>`), or null for any other path. */
export const languageHash = (pathname: string): string | null => hashAt(pathname, LANGUAGE_PICTURES_PATH);

/** An Italian picture's address is its path on the owner's bucket, which the page gives: only a path of the permitted form is asked, and the kept file is still checked against the hash. */
export const languageAddress: Address = (_sha256, path) => {
  if (typeof path !== "string") return null;
  const url = languageUrl(path);
  return url !== null && isLanguageUrl(new URL(url)) ? url : null;
};

/** The statuses that mean the server does not have the picture: the Italian bucket answers 403 for an object it lacks. */
export const LANGUAGE_ABSENT: readonly number[] = [403, 404, 410];

/** The statuses that mean the site does not have a Spanish or German picture: the Worker answers 404. */
export const SITE_ABSENT: readonly number[] = [404, 410];

/** A Spanish or German picture's address is built from its language and its hash alone, so it is always the permitted form; the check guards the one place that makes the request. */
export const siteAddress =
  (language: SiteLanguage): Address =>
  (sha256) => {
    const url = siteLanguageUrl(language, sha256);
    return isSiteLanguageUrl(new URL(url)) ? url : null;
  };

/** The language and hash a Spanish or German picture's request path names (`/pictures-es/<sha256>`, `/pictures-de/<sha256>`), or null for any other path. */
export function siteHash(pathname: string): { language: SiteLanguage; sha256: string } | null {
  for (const language of SITE_LANGUAGES) {
    const sha256 = hashAt(pathname, sitePicturesPath(language));
    if (sha256 !== null) return { language, sha256 };
  }
  return null;
}

/** The failure a write error means: a full disk or a quota is no room, anything else is a failure. */
export function failureOf(error: unknown): Failure {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "ENOSPC" || code === "EDQUOT" ? "no-room" : "failed";
}

export type FanMadeStore = {
  /** The whole files in the folder, hash to size; deletes every other entry, part files included. */
  held(): Promise<Record<string, number>>;
  /** Downloads, checks and keeps one picture: null when kept, else why not. Never rejects and leaves no part file. */
  fetch(sha256: string, name?: unknown): Promise<Failure | null>;
  remove(sha256: string): Promise<void>;
  /** The free bytes of the disk the folder is on, or null. */
  free(): Promise<number | null>;
  /** The path of a kept picture, or null. */
  fileOf(sha256: string): Promise<string | null>;
};

/** Reads a body into one array, cancelling the read as soon as the running total passes `MAX_BYTES`; null when it did. */
async function readCapped(body: ReadableStream<Uint8Array> | null): Promise<Uint8Array | null> {
  if (body === null) return new Uint8Array();
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return whole;
}

export function createFanMadeStore(dir: string, doFetch: FetchLike, timeoutMs: number = TIMEOUT_MS, address: Address = fanMadeAddress, absent: readonly number[] = [404, 410]): FanMadeStore {
  const at = (name: string): string => path.join(dir, name);
  const ready = (): Promise<unknown> => mkdir(dir, { recursive: true });
  // The part files a download has open now: reading the folder never deletes one of them.
  const inFlight = new Set<string>();

  async function download(sha256: string, siteName: unknown): Promise<Failure | null> {
    const url = isSha256(sha256) ? address(sha256, siteName) : null;
    if (url === null) return "failed";
    let body: Uint8Array | null;
    try {
      const response = await doFetch(url, { method: "GET", redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
      if (absent.includes(response.status)) return "missing";
      if (response.status !== 200) return "failed";
      body = await readCapped(response.body);
    } catch {
      return "offline";
    }
    if (body === null || body.byteLength === 0 || mediaTypeOf(body) === null || createHash("sha256").update(body).digest("hex") !== sha256) return "damaged";
    const name = `${sha256}.part`;
    const part = at(name);
    inFlight.add(name);
    try {
      await ready();
      await writeFile(part, body);
      await rename(part, at(sha256));
      return null;
    } catch (error: unknown) {
      await rm(part, { force: true });
      return failureOf(error);
    } finally {
      inFlight.delete(name);
    }
  }

  return {
    held: async () => {
      await ready();
      const held: Record<string, number> = {};
      for (const name of await readdir(dir)) {
        if (isSha256(name)) held[name] = (await stat(at(name))).size;
        else if (!inFlight.has(name)) await rm(at(name), { recursive: true, force: true });
      }
      return held;
    },
    fetch: async (sha256, name) => {
      try {
        return await download(sha256, name);
      } catch {
        return "failed";
      }
    },
    remove: async (sha256) => {
      if (isSha256(sha256)) await rm(at(sha256), { force: true });
    },
    free: async () => {
      try {
        await ready();
        const info = await statfs(dir);
        return info.bavail * info.bsize;
      } catch {
        return null;
      }
    },
    fileOf: async (sha256) => {
      if (!isSha256(sha256)) return null;
      try {
        return (await stat(at(sha256))).isFile() ? at(sha256) : null;
      } catch {
        return null;
      }
    },
  };
}

/** A kept picture as the app:// handler answers it: its file, its size and its type (read from its first bytes), or null when the hash names no whole picture. */
export async function pictureAnswer(store: FanMadeStore, sha256: string): Promise<{ file: string; size: number; type: "image/png" | "image/jpeg" } | null> {
  const file = await store.fileOf(sha256);
  if (file === null) return null;
  const handle = await open(file, "r");
  try {
    const head = new Uint8Array(8);
    await handle.read(head, 0, head.length, 0);
    const type = mediaTypeOf(head);
    return type === null ? null : { file, size: (await handle.stat()).size, type };
  } finally {
    await handle.close();
  }
}
