// What the web app smoke's checks share (webapp-smoke.ts, webapp-smoke-browsers.ts): the failure helper, the page opener and the text reader.
import type { Page } from "playwright";

import { FILES_FOLDERS } from "../../webapp/sw/kinds.ts";
import { explainingTimeout } from "./webapp-smoke-why.ts";

export const TIMEOUT = 90_000;

// The words of the first launch's question about pictures that the smoke looks for (`askSentence` in src/ui/words/messages/en/sheets.po). webapp-smoke-words.test.ts fails when the
// sentence no longer holds them, so a reworded question names this line and not a release run.
export const ASK_PHRASE = "Card pictures are saved on this device";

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

/** What the snapshot files in storage hold, read from outside the app: the newest whole file's generation, and whether its bytes contain `needle` (the settings are JSON text in the database). */
export type SnapshotFacts = { generation: number; holds: boolean; files: string };

/**
 * Reads both snapshot files (src/screens/data/web/snapshot.ts: a 52-byte header, then user.db as SQLite wrote it) and takes the newest whole one, the way the app does when it opens: its
 * length and SHA-256 must match the header. A file the writer holds this instant counts as missing. The app carries nothing for this; the page's storage is read from the smoke.
 */
export function snapshotHolds(page: Page, needle: string): Promise<SnapshotFacts> {
  return page.evaluate(async (wanted) => {
    const found: { generation: number; holds: boolean }[] = [];
    const files: string[] = [];
    try {
      const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle("middle-earth-player");
      for (const name of ["user-a.snap", "user-b.snap"]) {
        try {
          const bytes = new Uint8Array(await (await (await folder.getFileHandle(name)).getFile()).arrayBuffer());
          const view = new DataView(bytes.buffer);
          const generation = bytes.length >= 52 ? view.getFloat64(8) : 0;
          const length = bytes.length >= 52 ? view.getUint32(16) : 0;
          const hash = bytes.length >= 52 ? new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice(52))) : new Uint8Array();
          const whole = bytes.length === 52 + length && hash.length === 32 && hash.every((byte, at) => bytes[20 + at] === byte);
          files.push(`${name} generation ${generation}, ${bytes.length} bytes, ${whole ? "whole" : "not whole"}`);
          if (whole) found.push({ generation, holds: new TextDecoder("latin1").decode(bytes).includes(wanted) });
        } catch (error) {
          files.push(`${name} ${(error as { name?: string }).name ?? "unreadable"}`);
        }
      }
    } catch (error) {
      files.push(`no folder: ${(error as { name?: string }).name ?? "error"}`);
    }
    const newest = found.sort((a, b) => b.generation - a.generation)[0];
    return { generation: newest?.generation ?? 0, holds: newest?.holds ?? false, files: files.join("; ") };
  }, needle);
}

/** What polling for an answer saw: the last reading, and whether the stored generation moved past `after` while the answer was not in the file yet (a copy that was already on its way). */
export type SnapshotWait = SnapshotFacts & { movedWithout: boolean };

/** Polls `snapshotHolds` up to `within` ms until the newest whole file holds `needle`; returns the last reading. */
export async function snapshotUntilHolds(page: Page, needle: string, within: number, after: number): Promise<SnapshotWait> {
  const end = Date.now() + within;
  let movedWithout = false;
  let facts = await snapshotHolds(page, needle);
  for (;;) {
    if (!facts.holds && facts.generation > after) movedWithout = true;
    if (facts.holds || Date.now() >= end) return { ...facts, movedWithout };
    await page.waitForTimeout(150);
    facts = await snapshotHolds(page, needle);
  }
}
