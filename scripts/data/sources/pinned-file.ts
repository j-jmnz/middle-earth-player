import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Log } from "../../log.ts";
import { fetchAtPin, fetchBytesRetrying, RETRY_WAITS_MS, sha256, type SourceFile } from "./fetch.ts";

export type PinnedFileOptions = {
  /** Where the file is kept under `.cache/`. */
  cached: string;
  /** What the error tells the reader to run when the source answers other bytes. */
  resync: string;
  log: Log;
  // The asset mirror, read before the file's URL (scripts/data/mirror/client.ts, mirrorReader); null on a miss.
  mirror?: (hash: string) => Promise<Uint8Array | null>;
  get?: (url: string) => Promise<Uint8Array>;
  waits?: readonly number[];
};

/** A pinned file's bytes: the cache when it holds the pin, else the asset mirror, else its URL, each checked against the pin and kept in the cache. Throws when none has them. */
export async function pinnedFile(file: Pick<SourceFile, "url" | "sha256">, { cached, resync, log, mirror, get, waits = RETRY_WAITS_MS }: PinnedFileOptions): Promise<Uint8Array> {
  if (existsSync(cached)) {
    const body = new Uint8Array(readFileSync(cached));
    if (sha256(body) === file.sha256) return body;
  }
  let body = (await mirror?.(file.sha256)) ?? null;
  if (body && sha256(body) !== file.sha256) body = null;
  if (!body) {
    log.info(`fetching ${file.url}`);
    const fetched = await fetchAtPin(file.url, file.sha256, get ?? ((url) => fetchBytesRetrying(url, 600_000, log)), log, waits);
    if (fetched.hash !== file.sha256) throw new Error(`${file.url} has sha256 ${fetched.hash}, pinned ${file.sha256}. Run ${resync} and check the change.`);
    body = fetched.body;
  }
  mkdirSync(path.dirname(cached), { recursive: true });
  writeFileSync(cached, body);
  return body;
}
