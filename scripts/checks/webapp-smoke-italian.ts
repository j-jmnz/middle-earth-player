// The web app smoke's Italian picture check (webapp-smoke.ts; docs/architecture.md, Web app, Pictures): over a stand-in for the owner's bucket (scripts/webapp/stand-in-italian.ts, answered through the browser's routes on the
// bucket's own address, with CORS for the smoke's origin only) Download keeps the pictures the bucket has in the file cache at /pictures-it/<sha256> and passes over the one it refuses, an offline reload still draws a kept Italian
// picture from the site's own origin, and Remove takes them out again with the English pictures untouched. No request reaches the bucket before the player taps the language. The page reads the stand-in's list from
// `__ITALIAN_FILES__`, which only a page on this machine's loopback address honours (src/screens/images/language/source.ts), so a deployed site is not checked here.
import type { Page, Route } from "playwright";

import { FILES_CACHE } from "../../src/ui/web/offline-cache.ts";
import { ITALIAN_BUCKET, LANGUAGE_PICTURES_PATH } from "../../src/screens/images/language/files.ts";
import { standInItalian } from "../webapp/stand-in-italian.ts";
import { assert, open, text } from "./webapp-smoke-kit.ts";
import { goOffline, goOnline, type SettleRun } from "./webapp-smoke-settle.ts";

const SCANS = "/assets/assets/scans/";
const ROW = "language:it";
// The row's line while nothing of the language is here: its tap downloads ("Tap to download", "Click to download").
const NOTHING_HERE = /to download/;

const kept = (page: Page): Promise<string[]> =>
  page.evaluate(async ([name, folder]) => (await (await caches.open(name as string)).keys()).map((request) => new URL(request.url).pathname).filter((path) => path.startsWith(folder as string)).sort(), [FILES_CACHE, LANGUAGE_PICTURES_PATH]);

const scanCount = (page: Page): Promise<number> =>
  page.evaluate(async ([name, folder]) => (await (await caches.open(name as string)).keys()).filter((request) => new URL(request.url).pathname.startsWith(folder as string)).length, [FILES_CACHE, SCANS]);

type Read = { status: number; type: string | null; hash: string; drawn: boolean };

// Asks the site for a path as a page does (the service worker answers it), and draws it in an image: whether the browser decoded it.
export const readIn = (page: Page, path: string): Promise<Read> =>
  page.evaluate(async (address) => {
    const response = await fetch(address);
    const bytes = await response.arrayBuffer();
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const drawn = await new Promise<boolean>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth > 0);
      image.onerror = () => resolve(false);
      image.src = address;
    });
    return { status: response.status, type: response.headers.get("content-type"), hash: digest, drawn };
  }, path);

export async function italian(run: SettleRun, local: boolean): Promise<string> {
  assert(local, "the Italian check needs a local export: a deployed site does not read the stand-in's list");
  const { page, base, context } = run;
  const bucket = await standInItalian();
  const origin = new URL(base).origin;
  const asked: string[] = [];
  const answer = (route: Route): Promise<void> => {
    const url = route.request().url();
    asked.push(url);
    return route.fulfill(bucket.answerFor(url, origin));
  };
  await context.route(`${ITALIAN_BUCKET}/**`, answer);
  await context.addInitScript((rows) => {
    (globalThis as { __ITALIAN_FILES__?: unknown }).__ITALIAN_FILES__ = rows;
  }, bucket.files);
  try {
    await goOnline(run, "italian");
    await open(page, base, "/settings/language", "app-settings-page-language");
    await page.waitForSelector(`[data-testid="pictures-row-${ROW}"]`, { timeout: 20_000 });
    assert((await text(page, "app-settings-picture-language-en")).includes("Always on this device"), `the English option says "${await text(page, "app-settings-picture-language-en")}"`);
    assert(NOTHING_HERE.test(await text(page, `pictures-state-${ROW}`)), `the Italiano row says "${await text(page, `pictures-state-${ROW}`)}" before the tap`);
    // Opt-in: the page has been open, the modes did their work, and the bucket was never asked.
    assert(asked.length === 0 && (await kept(page)).length === 0, `the bucket was asked ${asked.length} times before the player tapped the language`);

    const scansBefore = await scanCount(page);
    await page.locator('[data-testid="app-settings-picture-language-it"]').click();
    // The run ends with the refused file passed over: the line says the server lacks some pictures, and the two others are kept.
    await page.waitForSelector('[data-testid="pictures-failure-language"]', { timeout: 30_000 });
    const line = await text(page, "pictures-failure-language");
    assert(/does not have some pictures/.test(line), `the failure line says "${line}"`);
    const want = bucket.held.map((file) => `${LANGUAGE_PICTURES_PATH}${file.sha256}`).sort();
    assert(JSON.stringify(await kept(page)) === JSON.stringify(want), `the cache holds ${JSON.stringify(await kept(page))}, not the ${want.length} pictures the bucket has`);
    assert(asked.length === bucket.files.length && asked.every((url) => url.startsWith(`${ITALIAN_BUCKET}/01/`)), `the bucket was asked for ${asked.join(", ")}`);
    const first = bucket.held[0];
    const lacking = bucket.refused;
    assert(first !== undefined, "no picture to read");
    const here = await readIn(page, `${LANGUAGE_PICTURES_PATH}${first.sha256}`);
    assert(here.status === 200 && here.type === "image/jpeg" && here.hash === first.sha256 && here.drawn, `the kept Italian picture reads as ${JSON.stringify(here)}`);
    const refused = await readIn(page, `${LANGUAGE_PICTURES_PATH}${lacking.sha256}`);
    assert(refused.status === 404 && !refused.drawn, `the refused picture reads as ${JSON.stringify(refused)}`);
    assert((await scanCount(page)) >= scansBefore, "the English pictures changed during the download");
    assert(/^On this device · some cards in English/.test(await text(page, `pictures-state-${ROW}`)), `the Italiano row says "${await text(page, `pictures-state-${ROW}`)}" after the download`);

    // Offline the page's own origin still draws it: the worker answers the path from the cache, with no request.
    const settled = await goOffline(run, "italian offline");
    asked.length = 0;
    await page.reload();
    await page.waitForSelector(`[data-testid="pictures-row-${ROW}"]`, { timeout: 60_000 });
    const offline = await readIn(page, `${LANGUAGE_PICTURES_PATH}${first.sha256}`);
    assert(offline.status === 200 && offline.hash === first.sha256 && offline.drawn, `offline the Italian picture reads as ${JSON.stringify(offline)}`);
    assert(!NOTHING_HERE.test(await text(page, `pictures-state-${ROW}`)), "the Italiano row forgot its pictures after the offline reload");
    assert(asked.length === 0, `the bucket was asked ${asked.length} times while offline`);
    await goOnline(run, "italian back");

    // Remove: the files go, the row is back to its first line, the path is a 404, and no English picture left the cache.
    await page.locator(`[data-testid="pictures-remove-${ROW}"]`).click();
    const question = await text(page, `pictures-ask-${ROW}`);
    assert(/English/.test(question), `the Remove question says "${question}"`);
    await page.locator(`[data-testid="pictures-confirm-${ROW}"]`).click();
    await page.waitForFunction((id) => ((document.querySelector(`[data-testid="pictures-state-${id}"]`) as HTMLElement | null)?.innerText ?? "").includes("to download"), ROW, { timeout: 20_000 });
    assert((await kept(page)).length === 0, `Remove left ${(await kept(page)).join(", ")} in the cache`);
    const gone = await readIn(page, `${LANGUAGE_PICTURES_PATH}${first.sha256}`);
    assert(gone.status === 404 && !gone.drawn, `a removed Italian picture reads as ${JSON.stringify(gone)}`);
    assert((await scanCount(page)) >= scansBefore, "Remove took English pictures with it");
    return `Download kept ${want.length} of ${bucket.files.length} pictures at ${LANGUAGE_PICTURES_PATH}<sha256> over CORS and passed over the refused one ("${line}"); offline the kept picture was drawn from the site's own origin with no request (${settled}); Remove emptied the folder and left the ${scansBefore} English pictures`;
  } finally {
    await context.unroute(`${ITALIAN_BUCKET}/**`, answer);
  }
}
