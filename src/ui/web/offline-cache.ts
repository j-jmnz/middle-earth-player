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

/** The export's list of the large files and their sizes, at the origin's root (`pnpm webapp build` writes it, scripts/webapp/offline-list.ts): what the picture queue sizes a download from. */
export const OFFLINE_LIST_FILE = "offline-files.json";

/** The kinds of large file the list groups: the card pictures, the music loops, and the booklets with what only a booklet reads. */
export type OfflineKind = "pictures" | "music" | "booklets";

/**
 * One folder's files: the file's path is the folder plus the name, and `files` maps the name to its size in bytes. `origin` is the id of the fan-made publisher whose pictures the folder holds; absent on official ones.
 * `pictures` is on a fan-made folder only: the build bundles none of its pictures, so it names each one's key (a card's code, `<code>.B` for side B), file name in `files`, width and height, which the page builds its
 * scan map entry from (src/screens/images/web/files.ts).
 */
export type OfflineFolder = { folder: string; files: Record<string, number>; origin?: string; pictures?: Record<string, [file: string, width: number, height: number]> };

/** The list `offline-files.json` holds. `campaigns` maps the id of each fan-made campaign the build packs pictures of to its publisher's id; absent while the build has none. */
export type OfflineList = { version: 1; kinds: Record<OfflineKind, OfflineFolder[]>; campaigns?: Record<string, string> };
