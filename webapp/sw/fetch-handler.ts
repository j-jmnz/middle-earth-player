// The service worker's answer to a request (docs/architecture.md, Web app). A shell file comes from the shell cache, a navigation gets its page from it (the network's own rules,
// webapp/sw/pages.ts), and a large file comes from the large-file cache, fetched and kept whole when it is first asked for. A request to another origin, a request that
// is not a GET and a path the build does not know pass to the network untouched: `respondTo` returns null for them.
import { answer, type Body, stored } from "./answer.ts";
import type { SwConfig } from "./config.ts";
import { isFanMadeKey, isLanguageKey, keyOf, kindOf } from "./kinds.ts";
import { keepShellFile, shellComplete } from "./lifecycle.ts";
import { dropOlderShells, fromOlder } from "./older.ts";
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

/**
 * The pauses before each further read of a kept file, on the paths where a read already failed or the network already failed while offline. WebKit's Cache API is served by another process, and for a moment
 * after the network goes off (Playwright's switch; a real tab that loses its connection) a read or a `respondWith` can fail where the same read works a moment later.
 */
export const RETRY_DELAYS_MS = [100, 300, 600] as const;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The answer from a kept file (null when the cache has none) and how many of RETRY_DELAYS_MS it used. A miss answers at once, with no wait. A cache that throws on the match or on reading the stored body (Safari has
 * answered "Load failed" for a file that was there) is read again after each pause; when the last read fails too, that counts as no file and the network answers. Nothing more is stored, deleted or fetched.
 */
async function readKept(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, body: Body, status = 200): Promise<{ response: Response | null; spent: number }> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const hit = await cache.match(urlOf(deps, key));
      return { response: hit ? await answer(hit, request, config.headers, body, status) : null, spent: attempt };
    } catch {
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined) return { response: null, spent: attempt };
      await pause(delay);
    }
  }
}

/** The read after a network failure: a read at each pause that the first read did not use (`spent`), or one at once when it used them all. A read that throws counts as a miss. */
async function lateRead(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, body: Body, status: number, spent: number): Promise<Response | null> {
  const delays = spent >= RETRY_DELAYS_MS.length ? [0] : RETRY_DELAYS_MS.slice(spent);
  for (const delay of delays) {
    if (delay > 0) await pause(delay);
    try {
      const hit = await cache.match(urlOf(deps, key));
      if (hit) return await answer(hit, request, config.headers, body, status);
    } catch {
      // Read again after the next pause, if there is one.
    }
  }
  return null;
}

/** The network's answer to `request`. When the network fails (offline), the kept file is read again, over about a second in all, before the failure stands: a read that missed a moment ago may not miss now. `kept` says the answer is that late read. */
async function networkOrKept(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, body: Body, status = 200, spent = 0): Promise<{ response: Response; kept: boolean }> {
  try {
    return { response: await deps.fetch(request), kept: false };
  } catch (error) {
    const late = await lateRead(cache, key, request, config, deps, body, status, spent);
    if (late) return { response: late, kept: true };
    throw error;
  }
}

/** A shell file this build has not kept yet, kept now (lifecycle.ts, fillShell) and read: null when it cannot be kept (offline, and no older build holds it, or bytes that are not the build's). */
async function keptNow(cache: CacheLike, key: string, request: Request, config: SwConfig, deps: WorkerDeps, status: number): Promise<Response | null> {
  try {
    await keepShellFile(config, deps, key);
  } catch {
    return null;
  }
  return (await readKept(cache, key, request, config, deps, "bytes", status)).response;
}

async function fromShell(key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<Response> {
  const cache = await deps.caches.open(config.shellCache);
  const { response, spent } = await readKept(cache, key, request, config, deps, "bytes", status);
  if (response) return response;
  // A shell that an install with no page open left to its fill: the file is kept first, so the page and the fill share one download.
  const kept = (await shellComplete(config, deps)) ? null : await keptNow(cache, key, request, config, deps, status);
  if (kept) return kept;
  // A file the install did not keep (an install of another build, or a cache the browser cleared): the network answers.
  return (await networkOrKept(cache, key, request, config, deps, "bytes", status, spent)).response;
}

// The folders whose files carry their hash in their names (as lifecycle.ts fetches them): a file there that this build lacks is an older build's, which only an older page asks for
// (older.ts answers it first). The large files' folders are inside `assets/` too, but ownAnswer answers them first.
const HASHED = ["_expo/static/", "assets/"];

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
  const { response: kept, spent } = await readKept(cache, key, request, config, deps, "blob");
  if (kept) return kept;
  const { response: network, kept: late } = await networkOrKept(cache, key, request, config, deps, "blob", 200, spent);
  // The late read of a kept file answers as a kept file does: only the network's own answer is kept or filled from.
  if (late) return network;
  if (request.headers.has("range")) {
    // The part goes to the page as the network answered it. The whole file is fetched once in the background when it is small enough (a loop; a booklet up to BOOKLET_FILL_LIMIT), so the next launch has it offline.
    if (network.status === 206) waitUntil(fill(key, config, deps));
    return network;
  }
  waitUntil(keepWhole(network.clone(), key, config, deps));
  return network;
}

/**
 * An Italian picture, by its path alone: the page puts it in the cache (images/language/web-backend.ts) after checking its hash, and only the cache answers. A picture that is not there is a 404 of the worker's own, with no
 * request to the network (the site has no such path), so a picture removed from the device is gone from every screen and an offline page never waits for one.
 */
async function fromKeptOnly(key: string, request: Request, config: SwConfig, deps: WorkerDeps): Promise<Response> {
  const cache: CacheLike = await deps.caches.open(config.filesCache);
  const { response } = await readKept(cache, key, request, config, deps, "blob");
  if (response) return response;
  const headers = new Headers(config.headers);
  headers.set("cache-control", "no-store");
  return new Response(null, { status: 404, headers });
}

/** How this build's rules answer `request`: the key it reads, the status, and the answer (started only when called); null when the worker leaves it to the network. */
function ownAnswer(request: Request, url: URL, key: string, config: SwConfig, deps: WorkerDeps, waitUntil: (work: Promise<unknown>) => void): { key: string; status: number; run: () => Promise<Response> } | null {
  const index = indexOf(config);
  if (index.shell.has(key)) return { key, status: 200, run: () => fromShell(key, request, config, deps) };
  // An Italian picture is answered from the cache only, never from the network: the page downloads it from the owner's bucket and keeps it.
  if (isLanguageKey(key)) return { key, status: 200, run: () => fromKeptOnly(key, request, config, deps) };
  // A fan-made picture is in no list of the build (the publisher's bucket changes without a release): its path, a SHA-256, is its whole name, and a large file like the rest.
  if (index.files.has(key) || isFanMadeKey(key)) return { key, status: 200, run: () => fromFiles(key, request, config, deps, waitUntil) };
  if (kindOf(key) === "files") return null;
  if (HASHED.some((folder) => key.startsWith(folder))) return { key, status: 200, run: () => deps.fetch(request) };
  if (request.mode !== "navigate") return null;
  const { page, status } = pageFor(url.pathname, index.pages, config.pages);
  // The not-found page may be missing from a cache that is being replaced; then the network's own 404 stands.
  return page === NOT_FOUND_KEY && !index.pages.has(page) ? null : { key: page, status, run: () => fromShell(page, request, config, deps, status) };
}

/**
 * While an older build's cache exists it answers first (older.ts). A page load that finds this build's shell complete deletes the older caches before it is answered, so the page
 * and every request after it are this build's.
 */
async function olderFirst(route: { key: string; status: number; run: () => Promise<Response> }, request: Request, config: SwConfig, deps: WorkerDeps): Promise<Response> {
  if (request.mode === "navigate" && (await shellComplete(config, deps).catch(() => false))) {
    await dropOlderShells(config, deps).catch(() => undefined);
    return route.run();
  }
  return (await fromOlder(route.key, request, config, deps, route.status)) ?? route.run();
}

/** The answer to `request`, or null when the worker leaves it to the network. */
export function respondTo(request: Request, config: SwConfig, deps: WorkerDeps, waitUntil: (work: Promise<unknown>) => void): Promise<Response> | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (url.origin !== deps.origin) return null;
  const key = keyOf(url.pathname);
  if (key === null) return null;
  const route = ownAnswer(request, url, key, config, deps, waitUntil);
  if (route === null) return null;
  // The large files are the same for every build.
  return kindOf(route.key) === "files" ? route.run() : olderFirst(route, request, config, deps);
}
