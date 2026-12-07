// The desktop app's fan-made pictures (docs/architecture.md, Fan-made pictures on the phone and the desktop): a folder in the profile, and the one request the policy permits (policy.ts, `isFanMadeUrl`). The page never
// asks the site: it asks this module through the preload, which downloads a picture to `<sha256>.part`, checks its SHA-256 and renames it to `<sha256>`; the app:// handler then serves the file at
// `/fan-made/<sha256>` (app-protocol.ts). A part file a closed app left is deleted when the folder is read. This is the twin of src/screens/images/fan-made/keep.ts (desktop/ imports nothing from src/).
// Node-only over an injected `fetch`, so fan-made.test.ts runs it in a temporary folder.
import { createHash } from "node:crypto";
import { mkdir, open, readdir, rename, rm, stat, statfs, writeFile } from "node:fs/promises";
import path from "node:path";

import { fanMadeUrl, FAN_MADE_PATH, isFanMadeUrl, isSha256 } from "./policy.ts";

/** Why a picture was not kept; the page words each (src/screens/images/fan-made/words.ts). */
export type Failure = "offline" | "missing" | "damaged" | "no-room" | "failed";

/** The part of `fetch` this uses: a plain GET that never follows a redirect (a redirect would leave the permitted address). */
export type FetchLike = (url: string, init: { method: "GET"; redirect: "error" }) => Promise<{ status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

/** The largest picture kept. A fan-made card is a few hundred kilobytes; a body past this is not one. */
export const MAX_BYTES = 32 * 1024 * 1024;

const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];

/** The media type of a picture's first bytes, or null for anything else. */
export function mediaTypeOf(head: Uint8Array): "image/png" | "image/jpeg" | null {
  if (PNG.every((byte, at) => head[at] === byte)) return "image/png";
  return JPEG.every((byte, at) => head[at] === byte) ? "image/jpeg" : null;
}

/** The hash a request path names (`/fan-made/<sha256>`), or null for any other path. */
export function fanMadeHash(pathname: string): string | null {
  if (!pathname.startsWith(FAN_MADE_PATH)) return null;
  const hash = pathname.slice(FAN_MADE_PATH.length);
  return isSha256(hash) ? hash : null;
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
  fetch(sha256: string): Promise<Failure | null>;
  remove(sha256: string): Promise<void>;
  /** The free bytes of the disk the folder is on, or null. */
  free(): Promise<number | null>;
  /** The path of a kept picture, or null. */
  fileOf(sha256: string): Promise<string | null>;
};

export function createFanMadeStore(dir: string, doFetch: FetchLike): FanMadeStore {
  const at = (name: string): string => path.join(dir, name);
  const ready = (): Promise<unknown> => mkdir(dir, { recursive: true });

  async function download(sha256: string): Promise<Failure | null> {
    const url = fanMadeUrl(sha256);
    // The address is built from a checked hash, so it is always the permitted form; this guards the one place that makes the request.
    if (!isSha256(sha256) || !isFanMadeUrl(new URL(url))) return "failed";
    let body: Uint8Array;
    try {
      const response = await doFetch(url, { method: "GET", redirect: "error" });
      if (response.status === 404 || response.status === 410) return "missing";
      if (response.status !== 200) return "failed";
      body = new Uint8Array(await response.arrayBuffer());
    } catch {
      return "offline";
    }
    if (body.byteLength === 0 || body.byteLength > MAX_BYTES || mediaTypeOf(body) === null || createHash("sha256").update(body).digest("hex") !== sha256) return "damaged";
    const part = at(`${sha256}.part`);
    try {
      await ready();
      await writeFile(part, body);
      await rename(part, at(sha256));
      return null;
    } catch (error: unknown) {
      await rm(part, { force: true });
      return failureOf(error);
    }
  }

  return {
    held: async () => {
      await ready();
      const held: Record<string, number> = {};
      for (const name of await readdir(dir)) {
        if (isSha256(name)) held[name] = (await stat(at(name))).size;
        else await rm(at(name), { recursive: true, force: true });
      }
      return held;
    },
    fetch: async (sha256) => {
      try {
        return await download(sha256);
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
