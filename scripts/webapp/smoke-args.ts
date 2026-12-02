// The flags of `pnpm webapp smoke` (scripts/checks/webapp-smoke.ts), parsed apart from the run so a test can read them.
import path from "node:path";

import { flagValue } from "../args.ts";

/** The engines the smoke runs on (`--browser`). WebKit is Playwright's own build of it, which is Safari's engine and not iOS (docs/development.md, The web app on Cloudflare). */
export const BROWSERS = ["chromium", "webkit"] as const;
export type BrowserName = (typeof BROWSERS)[number];

/**
 * The checks WebKit skips, by name, with the reason: what Playwright's build of the engine cannot do, never a check that fails for a reason in the app. None is known to be skipped yet: the
 * first WebKit run in the release workflow tells (docs/releasing.md, Web app), and a check that fails only because of Playwright's build goes here with that reason.
 */
export const WEBKIT_SKIPS: ReadonlyMap<string, string> = new Map();

export type SmokeArgs = {
  /** The engine to run on (`--browser`, chromium unless given). */
  browser: BrowserName;
  /** `--require-seed`: the export must be the seeded one, and the game checks fail instead of being skipped when it is not (the release job). */
  requireSeed: boolean;
  /** The export to serve (`--dir`): the seeded export `pnpm webapp build --e2e` makes, or the plain one; null when `--url` is given. */
  dir: string | null;
  /** A deployed site to check instead (`--url`): only the checks that need no seeded save and no local files run. */
  url: string | null;
};

/** `defaultDir` is the export to serve when neither flag is given. */
export function parseSmokeArgs(args: readonly string[], defaultDir: string): SmokeArgs {
  const dir = flagValue(args, "--dir");
  const url = flagValue(args, "--url");
  const requireSeed = args.includes("--require-seed");
  if (requireSeed && url !== undefined) throw new Error("--require-seed needs a seeded export (--dir): a deployed site has no seed route");
  const named = flagValue(args, "--browser") ?? "chromium";
  const browser = BROWSERS.find((name) => name === named);
  if (!browser) throw new Error(`--browser is ${BROWSERS.join(" or ")}, not "${named}"`);
  if (dir !== undefined && url !== undefined) throw new Error("--dir and --url cannot be given together: the smoke serves a folder or checks a site");
  if (url !== undefined) {
    const origin = new URL(url);
    if (origin.protocol !== "https:" && origin.hostname !== "127.0.0.1" && origin.hostname !== "localhost") throw new Error(`--url ${url} is not https: a service worker needs a secure origin`);
    return { browser, requireSeed, dir: null, url: origin.origin };
  }
  return { browser, requireSeed, dir: path.resolve(dir ?? defaultDir), url: null };
}
