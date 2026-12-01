// What `pnpm webapp build` writes into the service worker (scripts/webapp/worker-file.ts): the files of the build and what to do with them. The worker reads it as the
// constant SW_CONFIG, so its bytes change whenever a file of the shell, the list of large files or a header changes, and the browser installs the new worker.

/** One file of the shell: its path in the export (no leading slash), a hash of its content and its size. */
export type ShellEntry = { path: string; hash: string; size: number };

export type SwConfig = {
  /** A hash of the worker's code and of everything below: names the shell cache. */
  version: string;
  shellCache: string;
  shellPrefix: string;
  filesCache: string;
  /** The message that makes a waiting worker take over. */
  skipMessage: string;
  shell: ShellEntry[];
  /** The large files of this build, one path for each line (no leading slash). Entries of the large-file cache that are not here are dropped when a worker activates. */
  files: string;
  /** The export's pages with a parameter (`table/[saveId].html`), as webapp/routes.ts reads them. */
  pages: string[];
  /** The headers every answer from a cache carries, as `_headers` gives them to the network's. */
  headers: [name: string, value: string][];
};

declare const SW_CONFIG: SwConfig;

/** The config the build wrote into this worker. */
export function builtConfig(): SwConfig {
  return SW_CONFIG;
}
