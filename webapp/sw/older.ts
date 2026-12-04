// The older builds' shell caches while this build's shell is not complete (docs/architecture.md, Web app; lifecycle.ts says when that is). Until then the older build runs as its
// own worker ran it: every request the worker answers, but a large file's, is answered first from the older build's cache (`ranLast`), its pages, its unhashed files (canvaskit.wasm,
// the pdf.js worker, offline-files.json) and what its own workers ask for (expo-sqlite's) included, so an older page never runs on files of this build and the app opens offline
// as it did before the update. This build's files are kept in the background meanwhile. The first page load that finds this build's shell complete deletes the older caches
// before it is answered, and from then on this build answers everything.
import { answer } from "./answer.ts";
import type { SwConfig } from "./config.ts";
import type { CacheLike, WorkerDeps } from "./store.ts";

/** The names of the shell caches of other builds, which a new worker deletes. */
export function staleShellCaches(names: readonly string[], prefix: string, current: string): string[] {
  return names.filter((name) => name.startsWith(prefix) && name !== current);
}

const urlOf = (deps: WorkerDeps, key: string) => `${deps.origin}/${key}`;

// The cache of the build that ran last, as this worker life knows it: undefined until it is read once, null when there is none. Older caches never appear after activation.
let ranLast: CacheLike | null | undefined;

/**
 * The build that ran last is the oldest shell cache left: a worker deletes every other build's shell cache once its own shell is complete (at activate, or at the first page load
 * after its fill), so any later one is an install that did not finish (one WebKit stopped, or one that kept nothing with no page open) and may lack files. The Cache API lists
 * caches in the order they were made.
 */
async function olderBuild(config: SwConfig, deps: WorkerDeps): Promise<CacheLike | null> {
  if (ranLast === undefined) {
    const name = staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache)[0];
    ranLast = name === undefined ? null : await deps.caches.open(name);
  }
  return ranLast;
}

/** The answer from the older build's cache, or null when there is none or it lacks `key` (this build answers). A read that fails counts as a miss. */
export async function fromOlder(key: string, request: Request, config: SwConfig, deps: WorkerDeps, status = 200): Promise<Response | null> {
  try {
    const cache = await olderBuild(config, deps);
    const hit = cache ? await cache.match(urlOf(deps, key)) : undefined;
    return hit ? await answer(hit, request, config.headers, "bytes", status) : null;
  } catch {
    return null;
  }
}

/** Deletes the other builds' shell caches: from now on this build answers everything. */
export async function dropOlderShells(config: SwConfig, deps: WorkerDeps): Promise<void> {
  ranLast = null;
  for (const name of staleShellCaches(await deps.caches.keys(), config.shellPrefix, config.shellCache)) await deps.caches.delete(name);
}

/** Back to a fresh worker, for a test. */
export function resetOlder(): void {
  ranLast = undefined;
}
