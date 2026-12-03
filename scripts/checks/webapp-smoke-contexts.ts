// How the web app smoke gets a browser context (webapp-smoke.ts). A context of `browser.newContext()` is an ephemeral session: Safari's engine keeps nothing of it on disk and treats it as Private Browsing,
// where `navigator.storage.getDirectory()` (the origin private file system the saves are written to, src/screens/data/web/snapshot-store.ts) is unavailable (docs/releasing.md, Web app). So WebKit's contexts are
// persistent ones, each in a profile folder of its own that is removed when the context closes (`launchPersistentContext`: a browser process for each, which also gives each its own storage, as the checks
// that open a second context need). Chromium keeps its one browser and `newContext()` unless `--persistent` asks for profiles (smoke-args.ts).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";

import { launchChromiumProfile } from "../browser/chromium.ts";
import { launchWebkitProfile } from "../browser/webkit.ts";
import type { BrowserName } from "../webapp/smoke-args.ts";

/** A context with its first page; `close` closes it and removes its profile folder, if it had one. */
export type Opened = { context: BrowserContext; page: Page; close: () => Promise<void> };
export type OpenContext = (options: BrowserContextOptions) => Promise<Opened>;

// A persistent context starts with a page in some engines and none in others.
async function firstPage(context: BrowserContext): Promise<Page> {
  return context.pages()[0] ?? (await context.newPage());
}

/** Opens contexts in profiles of their own: `launch` starts the engine on a folder; the folder is removed at `close`. */
export function profileOpener(launch: (dir: string, options: BrowserContextOptions) => Promise<BrowserContext>): OpenContext {
  return async (options) => {
    const dir = mkdtempSync(path.join(tmpdir(), "mep-smoke-profile-"));
    const remove = () => rmSync(dir, { recursive: true, force: true });
    let context: BrowserContext;
    try {
      context = await launch(dir, options);
    } catch (error) {
      remove();
      throw error;
    }
    return {
      context,
      page: await firstPage(context),
      close: async () => {
        await context.close().catch(() => undefined);
        remove();
      },
    };
  };
}

/** Opens contexts of one launched browser (an ephemeral session each). */
export function sessionOpener(browser: Browser): OpenContext {
  return async (options) => {
    const context = await browser.newContext(options);
    return { context, page: await context.newPage(), close: () => context.close() };
  };
}

/** What the browser is launched with, so `main` only starts it: the opener, and what to close at the end. */
export async function openerFor(engine: BrowserName, persistent: boolean, launchBrowser: () => Promise<Browser>): Promise<{ open: OpenContext; closeAll: () => Promise<void> }> {
  if (persistent) return { open: profileOpener(engine === "webkit" ? launchWebkitProfile : launchChromiumProfile), closeAll: async () => undefined };
  const browser = await launchBrowser();
  return { open: sessionOpener(browser), closeAll: () => browser.close().catch(() => undefined) };
}
