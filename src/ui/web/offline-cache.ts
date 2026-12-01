// The names the web app's page and its service worker share (docs/architecture.md, Web app): the worker's file, the message that makes a waiting worker take over, and the caches. The page
// (worker-updates.ts) and a later picture queue read these; `pnpm webapp build` hands the same values to the worker (scripts/webapp/worker-file.ts), which imports nothing from src.

/** The service worker's file, at the origin's root. */
export const WORKER_FILE = "sw.js";

/** The page's message to a waiting worker: take over now. */
export const SKIP_WAITING_MESSAGE = "skip-waiting";

/** A shell cache is named for its build: the pages, the bundle, CanvasKit, the workers, the catalog, fonts, icons and sounds. Each worker version keeps its own and deletes the older ones. */
export const SHELL_CACHE_PREFIX = "mep-shell-";

/** The cache of the large files (card pictures, music loops, booklets): one for every version, since each file's name holds its hash. The page may add to it and read it with `caches.open`. */
export const FILES_CACHE = "mep-files";

/** The shell cache of a build. */
export function shellCacheName(version: string): string {
  return `${SHELL_CACHE_PREFIX}${version}`;
}
