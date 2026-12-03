// What the web app smoke's checks share (webapp-smoke.ts, webapp-smoke-browsers.ts): the failure helper, the page opener and the text reader.
import type { BrowserContext, Page } from "playwright";

import { FILES_FOLDERS } from "../../webapp/sw/kinds.ts";
import { explainingTimeout } from "./webapp-smoke-why.ts";

export const TIMEOUT = 90_000;

/** Thrown by a check that finds nothing to check (the export has no such file): the run records it as skipped, with this reason. */
export class Skipped extends Error {}

export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function open(page: Page, base: string, route: string, ready: string, timeout = TIMEOUT): Promise<void> {
  // A page that does not come up says what it shows instead (webapp-smoke-why.ts).
  await explainingTimeout(page, async () => {
    await page.goto(`${base}${route}`);
    await page.waitForSelector(`[data-testid="${ready}"]`, { timeout });
  });
}

export const text = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();

/** Whether a request path is a large file: a picture, a music loop, a booklet or what a booklet reads (the worker keeps these in their own cache, `FILES_FOLDERS`). */
export const isLargeFile = (pathname: string): boolean => FILES_FOLDERS.some((folder) => pathname.startsWith(`/${folder}`));

/** Follows the context's `setOffline`, which Playwright does not let a page of the check read back. */
export function trackOffline(context: BrowserContext): () => boolean {
  let offline = false;
  const set = context.setOffline.bind(context);
  context.setOffline = async (value: boolean) => {
    offline = value;
    await set(value);
  };
  return () => offline;
}

/**
 * The newest generation of the app's user.db snapshots in the origin's file storage (src/screens/data/web/snapshot.ts: the two files `user-a.snap` and `user-b.snap`, a float64 generation
 * at byte 8), 0 when there is none. With `until`, polls up to `within` ms for a generation it accepts, and returns the last one read. A file the writer holds is read again.
 */
export async function savedGeneration(page: Page, until?: (generation: number) => boolean, within = 0): Promise<number> {
  const read = (): Promise<number> =>
    page.evaluate(async () => {
      let newest = 0;
      try {
        const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("middle-earth-player");
        for (const name of ["user-a.snap", "user-b.snap"]) {
          try {
            const bytes = new Uint8Array(await (await (await folder.getFileHandle(name)).getFile()).slice(0, 16).arrayBuffer());
            if (bytes.length === 16) newest = Math.max(newest, new DataView(bytes.buffer).getFloat64(8));
          } catch {
            // Missing, or held by the writer this instant: the next read sees it.
          }
        }
      } catch {
        // No folder yet.
      }
      return newest;
    });
  const end = Date.now() + within;
  let generation = await read();
  while (until && !until(generation) && Date.now() < end) {
    await page.waitForTimeout(100);
    generation = await read();
  }
  return generation;
}
