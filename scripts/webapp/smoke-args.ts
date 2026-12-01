// The flags of `pnpm webapp smoke` (scripts/checks/webapp-smoke.ts), parsed apart from the run so a test can read them.
import path from "node:path";

import { flagValue } from "../args.ts";

export type SmokeArgs = {
  /** The export to serve (`--dir`): the seeded export `pnpm webapp build --e2e` makes, or the plain one; null when `--url` is given. */
  dir: string | null;
  /** A deployed site to check instead (`--url`): only the checks that need no seeded save and no local files run. */
  url: string | null;
};

/** `defaultDir` is the export to serve when neither flag is given. */
export function parseSmokeArgs(args: readonly string[], defaultDir: string): SmokeArgs {
  const dir = flagValue(args, "--dir");
  const url = flagValue(args, "--url");
  if (dir !== undefined && url !== undefined) throw new Error("--dir and --url cannot be given together: the smoke serves a folder or checks a site");
  if (url !== undefined) {
    const origin = new URL(url);
    if (origin.protocol !== "https:" && origin.hostname !== "127.0.0.1" && origin.hostname !== "localhost") throw new Error(`--url ${url} is not https: a service worker needs a secure origin`);
    return { dir: null, url: origin.origin };
  }
  return { dir: path.resolve(dir ?? defaultDir), url: null };
}
