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

async function fromShell(key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<Response> {
  const hit = await (await deps.caches.open(config.shellCache)).match(urlOf(deps, key));
  // A file the install did not keep (an install of another build, or a cache the browser cleared): the network answers.
  return hit ? answer(hit, request, config.headers, status) : deps.fetch(request);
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
  const hit = await cache.match(urlOf(deps, key));
  if (hit) return answer(hit, request, config.headers);
  const network = await deps.fetch(request);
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
