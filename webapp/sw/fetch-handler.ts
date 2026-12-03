// The service worker's answer to a request (docs/architecture.md, Web app). A shell file comes from the shell cache, a navigation gets its page from it (the network's own rules,
// webapp/sw/pages.ts), and a large file comes from the large-file cache, fetched and kept whole when it is first asked for. A request to another origin, a request that
// is not a GET and a path the build does not know pass to the network untouched: `respondTo` returns null for them.
import { answer, stored } from "./answer.ts";
import type { SwConfig } from "./config.ts";
import { keyOf, kindOf } from "./kinds.ts";
import { NOT_FOUND_KEY, pageFor } from "./pages.ts";
import type { CacheLike, WorkerDeps } from "./store.ts";

/** A whole file larger than this is not fetched in the background after a request for a part of it: Safari's audio asks for ranges of a loop. */
export const BACKGROUND_FILL_LIMIT = 16 * 1024 * 1024;

/**
 * The same limit for a booklet. pdf.js reads a booklet by ranges, so a booklet the player opened is on the device afterwards only if the worker fetches the whole file once, in the
 * background, after the first range: at most one more download of the file, and then it opens offline. The limit sits well above the largest booklet (fetch-handler.test.ts holds that).
 */
export const BOOKLET_FILL_LIMIT = 64 * 1024 * 1024;

const BOOKLETS = "assets/assets/booklets/";

/** The largest whole file the worker fetches in the background after a range of the file at `key`. */
export function fillLimitOf(key: string): number {
  return key.startsWith(BOOKLETS) ? BOOKLET_FILL_LIMIT : BACKGROUND_FILL_LIMIT;
}

type Index = { shell: Set<string>; pages: Set<string>; files: Set<string> };
const indexes = new WeakMap<SwConfig, Index>();

/** The config's paths as keys, by kind. Built once for a config. */
export function indexOf(config: SwConfig): Index {
  let index = indexes.get(config);
  if (!index) {
    const shell = new Set(config.shell.map((entry) => keyOf(entry.path) ?? ""));
    index = { shell, pages: new Set([...shell].filter((key) => key.endsWith(".html"))), files: new Set(config.files.split("\n").filter(Boolean).map((path) => keyOf(path) ?? "")) };
    indexes.set(config, index);
  }
  return index;
}

const urlOf = (deps: WorkerDeps, key: string) => `${deps.origin}/${key}`;

// The large files being fetched whole in the background, by key: one fetch for each file, however many ranges ask.
const filling = new Set<string>();

/** How long the worker waits before it reads a kept file once more after a read that failed, or after a network that failed. */
export const RETRY_MS = 150;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The answer from a kept file, or null when the cache has none. A cache that throws on the match or on reading the stored body (Safari has answered "Load failed" for a file that was there) is read once more
 * after RETRY_MS; a second failure counts as no file, and the network answers. Nothing more is stored, deleted or fetched.
 */
async function readKept(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<Response | null> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const hit = await cache.match(urlOf(deps, key));
      return hit ? await answer(hit, request, config.headers, status) : null;
    } catch {
      if (attempt > 0) return null;
      await pause(RETRY_MS);
    }
  }
}

/** The network's answer to `request`. When the network fails (offline), the kept file is read once more after RETRY_MS before the failure stands: a read that missed a moment ago may not miss now. `kept` says the answer is that late read. */
async function networkOrKept(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<{ response: Response; kept: boolean }> {
  try {
    return { response: await deps.fetch(request), kept: false };
  } catch (error) {
    await pause(RETRY_MS);
    const late = await readKept(cache, key, request, config, deps, status);
    if (late) return { response: late, kept: true };
    throw error;
  }
}

async function fromShell(key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<Response> {
  const cache = await deps.caches.open(config.shellCache);
  // A file the install did not keep (an install of another build, or a cache the browser cleared): the network answers.
  return (await readKept(cache, key, request, config, deps, status)) ?? (await networkOrKept(cache, key, request, config, deps, status)).response;
}

/** Keeps a whole large file. Nothing is kept for an answer that is not a plain 200 (a 404, a part), and a failed write (no room) is dropped: the file is fetched again next time. */
export async function keepWhole(response: Response, key: string, config: SwConfig, deps: WorkerDeps, limit = Infinity): Promise<void> {
  if (response.status !== 200) return;
  const declared = Number(response.headers.get("content-length"));
  if (declared > limit) return;
  try {
    const blob = await response.blob();
    if (blob.size > limit) return;
    await (await deps.caches.open(config.filesCache)).put(urlOf(deps, key), stored(blob, response.headers.get("content-type")));
  } catch {
    // A full disk or a dropped connection: the next request asks the network again.
  }
}

async function fill(key: string, config: SwConfig, deps: WorkerDeps): Promise<void> {
  if (filling.has(key)) return;
  filling.add(key);
  try {
    await keepWhole(await deps.fetch(urlOf(deps, key)), key, config, deps, fillLimitOf(key));
  } catch {
    // Offline: the part the page asked for was answered, or failed, by its own request.
  } finally {
    filling.delete(key);
  }
}

async function fromFiles(key: string, request: Request, config: SwConfig, deps: WorkerDeps, waitUntil: (work: Promise<unknown>) => void): Promise<Response> {
  const cache: CacheLike = await deps.caches.open(config.filesCache);
  const kept = await readKept(cache, key, request, config, deps);
  if (kept) return kept;
  const { response: network, kept: lateRead } = await networkOrKept(cache, key, request, config, deps);
  // The late read of a kept file answers as a kept file does: only the network's own answer is kept or filled from.
  if (lateRead) return network;
  if (request.headers.has("range")) {
    // The part goes to the page as the network answered it. The whole file is fetched once in the background when it is small enough (a loop; a booklet up to BOOKLET_FILL_LIMIT), so the next launch has it offline.
    if (network.status === 206) waitUntil(fill(key, config, deps));
    return network;
  }
  waitUntil(keepWhole(network.clone(), key, config, deps));
  return network;
}

/** The answer to `request`, or null when the worker leaves it to the network. */
export function respondTo(request: Request, config: SwConfig, deps: WorkerDeps, waitUntil: (work: Promise<unknown>) => void): Promise<Response> | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.origin !== deps.origin) return null;
  const key = keyOf(url.pathname);
  if (key === null) return null;
  const index = indexOf(config);
  if (index.shell.has(key)) return fromShell(key, request, config, deps);
  if (index.files.has(key)) return fromFiles(key, request, config, deps, waitUntil);
  if (kindOf(key) === "files") return null;
  if (request.mode !== "navigate") return null;
  const { page, status } = pageFor(url.pathname, index.pages, config.pages);
  // The not-found page may be missing from a cache that is being replaced; then the network's own 404 stands.
  return page === NOT_FOUND_KEY && !index.pages.has(page) ? null : fromShell(page, request, config, deps, status);
}
