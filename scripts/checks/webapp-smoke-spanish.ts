// The web app smoke's Spanish picture check (webapp-smoke.ts; docs/architecture.md, Language pictures on every platform): over a stand-in for the site's bucket (scripts/webapp/stand-in-spanish.ts, answered through
// the browser's routes on the page's own origin at /pictures/es/<sha256>) Download keeps the pictures the site has in the file cache at /pictures-es/<sha256>, passes over the one it lacks, an offline reload still draws
// a kept picture, and Remove takes them out again with the English pictures untouched. No request reaches /pictures/ before the player taps the language, and none goes to the Italian bucket. The page reads the
// stand-in's list from `__LANGUAGE_FILES__`, which only a page on this machine's loopback address honours (src/screens/images/language/source.ts), so a deployed site is not checked here.
import type { Page, Route } from "playwright";

import { FILES_CACHE } from "../../src/ui/web/offline-cache.ts";
import { picturesPathOf } from "../../src/screens/images/language/files.ts";
import { standInSpanish } from "../webapp/stand-in-spanish.ts";
import { readIn } from "./webapp-smoke-italian.ts";
import { assert, open, text } from "./webapp-smoke-kit.ts";
import { goOffline, goOnline, type SettleRun } from "./webapp-smoke-settle.ts";

const FOLDER = picturesPathOf("es");
const ROW = "language:es";
// The row's line while nothing of the language is here: its tap downloads ("Tap to download", "Click to download").
const NOTHING_HERE = /to download/;

const kept = (page: Page): Promise<string[]> =>
  page.evaluate(async ([name, folder]) => (await (await caches.open(name as string)).keys()).map((request) => new URL(request.url).pathname).filter((path) => path.startsWith(folder as string)).sort(), [FILES_CACHE, FOLDER]);

export async function spanish(run: SettleRun, local: boolean): Promise<string> {
  assert(local, "the Spanish check needs a local export: a deployed site does not read the stand-in's list");
  const { page, base, context } = run;
  const site = await standInSpanish();
  const origin = new URL(base).origin;
  const asked: string[] = [];
  const answer = (route: Route): Promise<void> => {
    const url = new URL(route.request().url());
    asked.push(url.pathname);
    return route.fulfill(site.answerFor(url.pathname));
  };
  await context.route(`${origin}/pictures/es/*`, answer);
  await context.addInitScript((rows) => {
    (globalThis as { __LANGUAGE_FILES__?: unknown }).__LANGUAGE_FILES__ = { es: rows };
  }, site.files);
  try {
    await goOnline(run, "spanish");
    await open(page, base, "/settings/language", "app-settings-page-language");
    await page.waitForSelector(`[data-testid="pictures-row-${ROW}"]`, { timeout: 20_000 });
    assert(NOTHING_HERE.test(await text(page, `pictures-state-${ROW}`)), `the Español row says "${await text(page, `pictures-state-${ROW}`)}" before the tap`);
    assert((await page.locator('[data-testid="pictures-row-language:de"]').count()) === 0, "a Deutsch row shows with no German list");
    // Opt-in: the page has been open, and the site was never asked for a Spanish picture.
    assert(asked.length === 0 && (await kept(page)).length === 0, `the site was asked ${asked.length} times before the player tapped the language`);

    await page.locator('[data-testid="app-settings-picture-language-es"]').click();
    await page.waitForSelector('[data-testid="pictures-failure-language-es"]', { timeout: 30_000 });
    const line = await text(page, "pictures-failure-language-es");
    assert(/does not have some pictures/.test(line), `the failure line says "${line}"`);
    const want = site.held.map((file) => `${FOLDER}${file.sha256}`).sort();
    assert(JSON.stringify(await kept(page)) === JSON.stringify(want), `the cache holds ${JSON.stringify(await kept(page))}, not the ${want.length} pictures the site has`);
    assert(asked.length === site.files.length && asked.every((path) => path.startsWith("/pictures/es/")), `the site was asked for ${asked.join(", ")}`);
    const first = site.held[0];
    assert(first !== undefined, "no picture to read");
    const here = await readIn(page, `${FOLDER}${first.sha256}`);
    assert(here.status === 200 && here.type === "image/jpeg" && here.hash === first.sha256 && here.drawn, `the kept Spanish picture reads as ${JSON.stringify(here)}`);
    // Download chose Español for the pictures and left the menus in English; the choice of English keeps the files and asks for nothing.
    const chosen = (code: string): Promise<string | null> => page.locator(`[data-testid="app-settings-picture-language-${code}"]`).getAttribute("aria-checked");
    assert((await chosen("es")) === "true" && (await page.locator('[data-testid="app-settings-language-en"]').getAttribute("aria-checked")) === "true", "Download did not choose the Spanish pictures alone");
    await page.locator('[data-testid="app-settings-picture-language-en"]').click();
    assert((await chosen("en")) === "true" && (await kept(page)).length === want.length && asked.length === site.files.length, "the choice of the English pictures touched the Spanish files");
    await page.locator('[data-testid="app-settings-picture-language-es"]').click();
    // The web app copies a change to the browser's storage a quarter of a second after it (src/screens/data/web/memory-databases.ts): the reload below reads the choice back, so it waits for that copy.
    await page.waitForTimeout(1000);
    const refused = await readIn(page, `${FOLDER}${site.refused.sha256}`);
    assert(refused.status === 404 && !refused.drawn, `the refused picture reads as ${JSON.stringify(refused)}`);

    // Offline the page's own origin still draws it: the worker answers the path from the cache, with no request.
    const settled = await goOffline(run, "spanish offline");
    asked.length = 0;
    await page.reload();
    await page.waitForSelector(`[data-testid="pictures-row-${ROW}"]`, { timeout: 60_000 });
    const offline = await readIn(page, `${FOLDER}${first.sha256}`);
    assert(offline.status === 200 && offline.hash === first.sha256 && offline.drawn, `offline the Spanish picture reads as ${JSON.stringify(offline)}`);
    assert(!NOTHING_HERE.test(await text(page, `pictures-state-${ROW}`)), "the Español row forgot its pictures after the offline reload");
    assert(asked.length === 0, `the site was asked ${asked.length} times while offline`);
    await goOnline(run, "spanish back");

    // Remove: the files go, the row is back to its first line, and the path is a 404.
    await page.locator(`[data-testid="pictures-remove-${ROW}"]`).click();
    const question = await text(page, `pictures-ask-${ROW}`);
    assert(/Spanish/.test(question) && /English/.test(question), `the Remove question says "${question}"`);
    await page.locator(`[data-testid="pictures-confirm-${ROW}"]`).click();
    await page.waitForFunction((id) => ((document.querySelector(`[data-testid="pictures-state-${id}"]`) as HTMLElement | null)?.innerText ?? "").includes("to download"), ROW, { timeout: 20_000 });
    assert((await kept(page)).length === 0, `Remove left ${(await kept(page)).join(", ")} in the cache`);
    const gone = await readIn(page, `${FOLDER}${first.sha256}`);
    assert(gone.status === 404 && !gone.drawn, `a removed Spanish picture reads as ${JSON.stringify(gone)}`);
    return `Download kept ${want.length} of ${site.files.length} pictures at ${FOLDER}<sha256> from the page's own origin and passed over the missing one ("${line}"); offline the kept picture was drawn with no request (${settled}); Remove emptied the folder`;
  } finally {
    await context.unroute(`${origin}/pictures/es/*`, answer);
  }
}
