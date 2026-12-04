// The service worker's install and activate (docs/architecture.md, Web app). With a page of the site open, install keeps every file of the shell in a cache named for the build;
// a file whose build hash an older shell cache already holds is copied from it, so an update downloads only what changed. An install that fails part way deletes what it wrote and
// fails, which leaves the old worker in control. Each fetched file is checked against the build's hash before it is kept: a proxy or a host that rewrites a page fails the install,
// which leaves the old worker in control and is tried again at the next visit, rather than storing a file the build did not make. A whole shell is marked complete.
//
// With no page open, install keeps nothing, so the worker takes over at once. WebKit stops a site's workers 10 s after its last page closes, at once when memory is short, and an
// installing worker too (SWServer.cpp, terminateServiceWorkersTimer): the whole shell does not install in that time. A worker that breaks the page load (issue #392) then stays in
// control, since its page never loads to run the update. The new worker keeps the shell after it takes over (`fillShell`, from its fetch events, or at once when the update
// ribbon's Reload asks it to take over). Until the shell is complete the older builds' caches stay: unchanged files are copied from them, and a page load that cannot get this
// build's page gets the older build's (fetch-handler.ts), so the app still opens offline and a page the build did not make is not answered. Activate deletes the entries of the
// large-file cache this build no longer has, and the older builds' shell caches once this shell is complete.
import { HASH_HEADER, stored } from "./answer.ts";
import type { ShellEntry, SwConfig } from "./config.ts";
import { keyOf } from "./kinds.ts";
import type { CachesLike, WorkerDeps } from "./store.ts";

/** How many files install fetches at once. */
export const INSTALL_PARALLEL = 6;

/** The names of the shell caches of other builds, which a new worker deletes. */
export function staleShellCaches(names: readonly string[], prefix: string, current: string): string[] {
  return names.filter((name) => name.startsWith(prefix) && name !== current);
}

/** The large-file entries to delete: the URLs whose key is not in this build's list. `origin` is stripped from each URL. */
export function staleFiles(urls: readonly string[], keep: ReadonlySet<string>, origin: string): string[] {
  return urls.filter((url) => url.startsWith(`${origin}/`) && !keep.has(url.slice(origin.length + 1)));
}

/** The entry that marks a build's shell cache complete. No request names it: it is not a file of the build. */
export const SHELL_COMPLETE_KEY = "__mep-shell-complete";

const completeUrl = (deps: WorkerDeps) => `${deps.origin}/${SHELL_COMPLETE_KEY}`;

/** The first 16 hex digits of the SHA-256 of a body: the hash `pnpm webapp build` gives each shell file (`hashOf`, scripts/webapp/worker-file.ts). */
export async function contentHash(body: Blob): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await body.arrayBuffer()));
  return Array.from(digest.slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The stored file for `url` when its stored hash is the build's. */
async function sameHash(cache: { match(request: string): Promise<Response | undefined> }, url: string, entry: ShellEntry): Promise<Response | undefined> {
  const hit = await cache.match(url);
  return hit && hit.headers.get(HASH_HEADER) === entry.hash ? hit : undefined;
}

type CacheOf = Awaited<ReturnType<CachesLike["open"]>>;

// The shell files being kept, by URL: a fill and a page's request for the same file share one fetch.
const keeping = new Map<string, Promise<void>>();

/** Keeps one shell file, or joins the keeping of it already on the way. */
function keepEntry(entry: ShellEntry, target: CacheOf, earlier: CacheOf[], deps: WorkerDeps): Promise<void> {
  const url = `${deps.origin}/${keyOf(entry.path) ?? entry.path}`;
  let work = keeping.get(url);
  if (!work) {
    work = keepNew(entry, url, target, earlier, deps).finally(() => keeping.delete(url));
    keeping.set(url, work);
  }
  return work;
}

async function keepNew(entry: ShellEntry, url: string, target: CacheOf, earlier: CacheOf[], deps: WorkerDeps): Promise<void> {
  if (await sameHash(target, url, entry)) return;
  for (const cache of earlier) {
    const hit = await sameHash(cache, url, entry);
    if (hit) {
      await target.put(url, hit);
      return;
    }
  }
  // A file whose name holds its hash is the same for ever, so the browser's own copy may serve it; any other is asked of the server.
  const hashed = entry.path.startsWith("_expo/static/") || entry.path.startsWith("assets/");
  const response = await deps.fetch(url, { cache: hashed ? "default" : "reload" });
  if (!response.ok) throw new Error(`${entry.path}: ${response.status}`);
  const body = await response.blob();
  const got = await contentHash(body);
  if (got !== entry.hash) throw new Error(`${entry.path}: the bytes served are not the build's (hash ${got}, expected ${entry.hash})`);
  await target.put(url, stored(body, response.headers.get("content-type"), entry.hash));
}

/** This build's shell cache and the older builds' shell caches, which unchanged files are copied from. */
async function shellCaches(config: SwConfig, deps: WorkerDeps): Promise<{ target: CacheOf; earlier: CacheOf[] }> {
  const target = await deps.caches.open(config.shellCache);
  const names = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache);
  return { target, earlier: await Promise.all(names.map((name) => deps.caches.open(name))) };
}

/** Keeps every shell file, INSTALL_PARALLEL at a time, then marks the cache complete. A failure stops the files not started and is thrown once the rest end; what was kept stays. */
async function keepAll(config: SwConfig, deps: WorkerDeps, target: CacheOf, earlier: CacheOf[]): Promise<void> {
  const queue = [...config.shell];
  const worker = async (): Promise<void> => {
    try {
      for (let entry = queue.shift(); entry; entry = queue.shift()) await keepEntry(entry, target, earlier, deps);
    } catch (error) {
      // The other fetches stop at their next file: the keeping has failed.
      queue.length = 0;
      throw error;
    }
  };
  // Every fetch on the way ends before the failure is thrown, so nothing is written after it (precache then deletes the cache).
  const failed = (await Promise.allSettled(Array.from({ length: INSTALL_PARALLEL }, worker))).find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
  await target.put(completeUrl(deps), new Response(null));
}

/** Install with a page open: the whole shell, or nothing and a failure. */
export async function precache(config: SwConfig, deps: WorkerDeps): Promise<void> {
  const { target, earlier } = await shellCaches(config, deps);
  try {
    await keepAll(config, deps, target, earlier);
  } catch (error) {
    await deps.caches.delete(config.shellCache);
    throw error;
  }
}

/** Install: the whole shell while a page of the site is open; nothing with none, so the worker takes over before the browser stops it. */
export async function install(config: SwConfig, deps: WorkerDeps, pageOpen: boolean): Promise<void> {
  if (pageOpen) await precache(config, deps);
}

/** How long a worker waits after a failed fill before its fetch events start another: a file that fails (a 404, a rewriting proxy) is not fetched again at each request. */
export const FILL_RETRY_MS = 60_000;

// The shell fill on the way, the version whose shell is known complete (a worker asks the cache once, not at each request), and when the last fill failed.
let shellFill: Promise<void> | null = null;
let completeVersion: string | null = null;
let failedAt = -Infinity;

/** Whether this build's shell cache is complete. */
export async function shellComplete(config: SwConfig, deps: WorkerDeps): Promise<boolean> {
  if (completeVersion === config.version) return true;
  const complete = (await (await deps.caches.open(config.shellCache)).match(completeUrl(deps))) !== undefined;
  if (complete) completeVersion = config.version;
  return complete;
}

/**
 * Keeps the shell files this build lacks: the work of an install that ran with no page open. A worker's fetch events call it; a fill that fails (offline) keeps what it kept, and
 * one that starts FILL_RETRY_MS later goes on from there. `now` asks at once, whatever failed before: the update ribbon's Reload (worker.ts).
 */
export function fillShell(config: SwConfig, deps: WorkerDeps, now = false): Promise<void> {
  if (completeVersion === config.version) return Promise.resolve();
  if (!now && Date.now() - failedAt < FILL_RETRY_MS) return Promise.resolve();
  shellFill ??= (async () => {
    if (await shellComplete(config, deps)) return;
    const { target, earlier } = await shellCaches(config, deps);
    await keepAll(config, deps, target, earlier);
    completeVersion = config.version;
  })()
    .catch((error: unknown) => {
      failedAt = Date.now();
      throw error;
    })
    .finally(() => {
      shellFill = null;
    });
  return shellFill;
}

/** Keeps one shell file of an incomplete shell, for a page's request: copied from an older build's cache when it holds the same file, else fetched and checked. */
export async function keepShellFile(config: SwConfig, deps: WorkerDeps, key: string): Promise<void> {
  const entry = config.shell.find((candidate) => (keyOf(candidate.path) ?? candidate.path) === key);
  if (!entry) return;
  const { target, earlier } = await shellCaches(config, deps);
  await keepEntry(entry, target, earlier, deps);
}

/** The older builds' shell caches, newest first: an incomplete shell answers from them what it cannot answer itself (fetch-handler.ts, fromOlder). */
export async function olderShells(config: SwConfig, deps: WorkerDeps): Promise<CacheOf[]> {
  const names = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache).reverse();
  return Promise.all(names.map((name) => deps.caches.open(name)));
}

/** Deletes the other builds' shell caches. */
export async function dropOlderShells(config: SwConfig, deps: WorkerDeps): Promise<void> {
  for (const name of staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache)) await deps.caches.delete(name);
}

/** Deletes the large files this build dropped. */
export async function dropStaleFiles(config: SwConfig, deps: WorkerDeps): Promise<void> {
  const keep = new Set(config.files.split("\n").filter(Boolean).map((path) => keyOf(path) ?? path));
  const files = await deps.caches.open(config.filesCache);
  for (const url of staleFiles((await files.keys()).map((request) => request.url), keep, deps.origin)) await files.delete(url);
}

/**
 * Activate: the large files this build dropped are deleted. The other builds' shell caches are deleted when this shell is complete; an incomplete shell keeps them, to copy
 * unchanged files from and to answer an older page with (fetch-handler.ts), until a page load gets this build's page from a complete shell.
 */
export async function activate(config: SwConfig, deps: WorkerDeps): Promise<void> {
  if (await shellComplete(config, deps)) await dropOlderShells(config, deps);
  await dropStaleFiles(config, deps);
}

/** Back to a fresh worker, for a test. */
export function resetShellState(): void {
  shellFill = null;
  completeVersion = null;
  failedAt = -Infinity;
  keeping.clear();
}
