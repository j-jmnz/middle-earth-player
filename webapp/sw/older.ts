// The older builds' shell caches while this build's shell is not complete (docs/architecture.md, Web app; lifecycle.ts says when that is). A page load that cannot get this
// build's page gets the older build's, and the worker records which build each such page is (a record in this build's shell cache under CLIENT_PREFIX and the page's client id,
// so it outlives the worker), so every file that page asks for comes from the same build, its unhashed files too (canvaskit.wasm, the pdf.js worker, offline-files.json): an
// older page never runs on files of this build. The older caches and the records are deleted at a page load that gets this build's page from a complete shell.
import { answer } from "./answer.ts";
import type { SwConfig } from "./config.ts";
import type { CacheLike, WorkerDeps } from "./store.ts";

/** The names of the shell caches of other builds, which a new worker deletes. */
export function staleShellCaches(names: readonly string[], prefix: string, current: string): string[] {
  return names.filter((name) => name.startsWith(prefix) && name !== current);
}

/** The start of the key of a page's record: the page's client id follows, and the record's body names the older build's cache that answers the page. */
export const CLIENT_PREFIX = "__mep-older-client/";

const urlOf = (deps: WorkerDeps, key: string) => `${deps.origin}/${key}`;
const recordUrl = (deps: WorkerDeps, clientId: string) => urlOf(deps, `${CLIENT_PREFIX}${encodeURIComponent(clientId)}`);

// Whether an older build's cache may still exist, as this worker life knows it: null until it is read once.
let olderExist: boolean | null = null;

/** The older builds' shell caches, newest first, with their names. */
export async function olderShells(config: SwConfig, deps: WorkerDeps): Promise<{ name: string; cache: CacheLike }[]> {
  const names = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache).reverse();
  olderExist = names.length > 0;
  return Promise.all(names.map(async (name) => ({ name, cache: await deps.caches.open(name) })));
}

/** Deletes the other builds' shell caches and the pages' records. */
export async function dropOlderShells(config: SwConfig, deps: WorkerDeps): Promise<void> {
  if (olderExist === false) return;
  const names = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache);
  for (const name of names) await deps.caches.delete(name);
  const shell = await deps.caches.open(config.shellCache);
  for (const request of await shell.keys()) if (request.url.startsWith(urlOf(deps, CLIENT_PREFIX))) await shell.delete(request.url);
  olderExist = false;
}

/**
 * The older build's page for a page load, from the newest older cache that holds it, with the record that ties the new page (`clientId`, the event's resultingClientId) to that
 * build; null when no older cache holds it. A read that fails counts as a miss.
 */
export async function olderPage(key: string, request: Request, config: SwConfig, deps: WorkerDeps, status: number, clientId: string | undefined): Promise<Response | null> {
  try {
    for (const { name, cache } of await olderShells(config, deps)) {
      const hit = await cache.match(urlOf(deps, key));
      if (!hit) continue;
      const page = await answer(hit, request, config.headers, "bytes", status);
      // The record is written before the page is answered, so its first request already finds it.
      if (clientId) await (await deps.caches.open(config.shellCache)).put(recordUrl(deps, clientId), new Response(name));
      return page;
    }
  } catch {
    // The network answers.
  }
  return null;
}

/**
 * The answer to an older page's request: from its build's cache, else the network (never this build's file); null when the request is not an older page's. A worker life reads
 * once whether an older cache exists, so with none a request costs nothing more.
 */
export async function forOlderPage(key: string, request: Request, config: SwConfig, deps: WorkerDeps, clientId: string): Promise<Response | null> {
  if (olderExist === null) olderExist = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache).length > 0;
  if (!olderExist) return null;
  let name: string;
  try {
    const record = await (await deps.caches.open(config.shellCache)).match(recordUrl(deps, clientId));
    if (!record) return null;
    name = await record.text();
  } catch {
    return null;
  }
  try {
    const hit = (await deps.caches.keys()).includes(name) ? await (await deps.caches.open(name)).match(urlOf(deps, key)) : undefined;
    if (hit) return await answer(hit, request, config.headers, "bytes");
  } catch {
    // The network answers.
  }
  return deps.fetch(request);
}

/** Back to a fresh worker, for a test. */
export function resetOlder(): void {
  olderExist = null;
}
