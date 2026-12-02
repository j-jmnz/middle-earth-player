// The service worker's install and activate (docs/architecture.md, Web app). Install keeps every file of the shell in a cache named for the build; a file whose build hash an
// older shell cache already holds is copied from it, so an update downloads only what changed. An install that fails part way deletes what it wrote and fails, which leaves the
// old worker in control. Each fetched file is checked against the build's hash before it is kept: a proxy or a host that rewrites a page fails the install, which leaves the old worker
// in control and is tried again at the next visit, rather than storing a file the build did not make. Activate deletes the shell caches of other builds and the entries of the large-file cache this build no longer has.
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

async function keepEntry(entry: ShellEntry, target: Awaited<ReturnType<CachesLike["open"]>>, earlier: Awaited<ReturnType<CachesLike["open"]>>[], deps: WorkerDeps): Promise<void> {
  const key = keyOf(entry.path) ?? entry.path;
  const url = `${deps.origin}/${key}`;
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

/** Install: the whole shell, or nothing and a failure. */
export async function precache(config: SwConfig, deps: WorkerDeps): Promise<void> {
  const target = await deps.caches.open(config.shellCache);
  const names = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache);
  const earlier = await Promise.all(names.map((name) => deps.caches.open(name)));
  const queue = [...config.shell];
  try {
    const worker = async (): Promise<void> => {
      try {
        for (let entry = queue.shift(); entry; entry = queue.shift()) await keepEntry(entry, target, earlier, deps);
      } catch (error) {
        // The other fetches stop at their next file: the install has failed.
        queue.length = 0;
        throw error;
      }
    };
    await Promise.all(Array.from({ length: INSTALL_PARALLEL }, worker));
  } catch (error) {
    await deps.caches.delete(config.shellCache);
    throw error;
  }
}

/** Activate: the other builds' shell caches and the large files this build dropped are deleted. */
export async function clean(config: SwConfig, deps: WorkerDeps): Promise<void> {
  for (const name of staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache)) await deps.caches.delete(name);
  const keep = new Set(config.files.split("\n").filter(Boolean).map((path) => keyOf(path) ?? path));
  const files = await deps.caches.open(config.filesCache);
  for (const url of staleFiles((await files.keys()).map((request) => request.url), keep, deps.origin)) await files.delete(url);
}
