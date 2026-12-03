// The flags of `pnpm webapp smoke` (scripts/checks/webapp-smoke.ts), parsed apart from the run so a test can read them.
import path from "node:path";

import { flagValue } from "../args.ts";

/** The engines the smoke runs on (`--browser`). WebKit is Playwright's own build of it, which is Safari's engine and not iOS (docs/development.md, The web app on Cloudflare). */
export const BROWSERS = ["chromium", "webkit"] as const;
export type BrowserName = (typeof BROWSERS)[number];
/** `--browser`: one engine, or `all` for both at the same time (smoke-all.ts). */
export const BROWSER_CHOICES = [...BROWSERS, "all"] as const;
export type BrowserChoice = (typeof BROWSER_CHOICES)[number];

/**
 * The checks WebKit skips, by name, with the reason: what Playwright's build of the engine cannot do, never a check that fails for a reason in the app. None is skipped: each failure the WebKit runs showed was a fault of a check (docs/releasing.md, Web app),
 * and a check that fails only because of Playwright's build goes here with that reason.
 */
export const WEBKIT_SKIPS: ReadonlyMap<string, string> = new Map();

export type SmokeArgs = {
  /** The engine to run on (`--browser`, chromium unless given), or `all` for both side by side. */
  browser: BrowserChoice;
  /** The export to serve (`--dir`, `pnpm webapp build`'s by default); null when `--url` is given. */
  dir: string | null;
  /** A deployed site to check instead (`--url`): only the checks that need no saved game and no local files run. */
  url: string | null;
  /**
   * Whether each context is a persistent one in a profile folder of its own (`--persistent`, `--ephemeral` to refuse it). WebKit's default is yes: its `newContext()` is an ephemeral session, which
   * Safari's engine treats as Private Browsing and which has no origin private file system. Chromium's default is no.
   */
  persistent: boolean;
  /** A folder for what each failed check leaves (`--artifacts`): its screenshot and its full text (webapp-smoke-artifacts.ts). Null, the default, saves nothing. */
  artifacts: string | null;
  /** Whether the smoke serves a diagnostic worker in place of `sw.js` and runs the diagnosis of a kept file's offline answer (`--diagnose-worker`; webapp-smoke-diagnose.ts). Needs a local export. */
  diagnoseWorker: boolean;
};

/** `defaultDir` is the export to serve when neither flag is given. */
export function parseSmokeArgs(args: readonly string[], defaultDir: string): SmokeArgs {
  const dir = flagValue(args, "--dir");
  const url = flagValue(args, "--url");
  const named = flagValue(args, "--browser") ?? "chromium";
  const browser = BROWSER_CHOICES.find((name) => name === named);
  if (!browser) throw new Error(`--browser is ${BROWSER_CHOICES.join(", ")}, not "${named}"`);
  if (args.includes("--persistent") && args.includes("--ephemeral")) throw new Error("--persistent and --ephemeral cannot be given together");
  const artifactsDir = flagValue(args, "--artifacts");
  const artifacts = artifactsDir === undefined ? null : path.resolve(artifactsDir);
  const persistent = args.includes("--persistent") || (!args.includes("--ephemeral") && browser === "webkit");
  const diagnoseWorker = args.includes("--diagnose-worker");
  if (diagnoseWorker && url !== undefined) throw new Error("--diagnose-worker needs a local export: a deployed site's worker cannot be replaced");
  if (dir !== undefined && url !== undefined) throw new Error("--dir and --url cannot be given together: the smoke serves a folder or checks a site");
  if (url !== undefined) {
    const origin = new URL(url);
    if (origin.protocol !== "https:" && origin.hostname !== "127.0.0.1" && origin.hostname !== "localhost") throw new Error(`--url ${url} is not https: a service worker needs a secure origin`);
    return { browser, dir: null, url: origin.origin, persistent, artifacts, diagnoseWorker };
  }
  return { browser, dir: path.resolve(dir ?? defaultDir), url: null, persistent, artifacts, diagnoseWorker };
}
