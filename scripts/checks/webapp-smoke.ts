// `pnpm webapp smoke`: the web app checked in Chromium end to end (docs/development.md, The web app on Cloudflare). It serves a built export (webapp/build/web-e2e, the seeded one
// `pnpm webapp build --e2e` makes, or webapp/build/web, or `--dir <folder>`) the way Cloudflare does (scripts/webapp/asset-server.ts: the `_headers` file, the page routes and the 404 are
// the deploy's), or loads a deployed site (`--url <origin>`, which skips what needs the local files and a seeded save). It prints only failures and a summary line; `--verbose` lists each check.
//   - the headers: the worker and the pages are asked about on every load, the hashed files stay, everything is isolated;
//   - the page is cross-origin isolated and the app opens;
//   - the service worker installs, controls the page and holds the whole shell;
//   - with the network off, a reload opens the app, still isolated; a page, a route with a parameter and an unknown path get the deploy's answers; a large file once seen is kept and answers a range;
//   - a saved game (the seeded /e2e/duo) opens on the table with the network off, one move is accepted and is there after another reload;
//   - a second page of the same browser shows the other-tab screen and opens the app when the first closes;
//   - the first launch asks how pictures come, once;
//   - offline, a briefing whose pictures are not on the device draws those cards as text, says how many, and shows no error; online, the queue fills the cache for the scenario with no reload,
//     and the same card shows its picture offline;
//   - Remove on the Pictures page deletes pictures and no save;
//   - a rebuilt worker with one changed shell file shows the update ribbon, and Reload moves the page to the new version;
//   - a browser inside another app (a Discord user agent) shows "Open in Chrome" and saves nothing; a page served without isolation shows "This browser cannot run the app" and no error;
//     Safari on an iPhone in a tab shows the install steps before the pictures question, Not now reaches the app, stays gone after a reload, and Settings shows the steps again;
//   - the Saves page says "No backup yet", and the time once a backup is made; the table holds the page still (no pinch, no callout) and the page does not bounce.
// Flags: scripts/webapp/smoke-args.ts. Needs Chromium (scripts/browser/chromium.ts); it is not part of `pnpm test`: the release job runs it on the deployed site.
import { existsSync } from "node:fs";
import path from "node:path";

import type { Browser, BrowserContext, Page } from "playwright";

import { FILES_CACHE, SHELL_CACHE_PREFIX, WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import type { SwConfig } from "../../webapp/sw/config.ts";
import { launchChromium } from "../browser/chromium.ts";
import { duration, runScript, type Log } from "../log.ts";
import { createSite, serveSite, type Overlay, type Site } from "../webapp/asset-server.ts";
import { filesIn } from "../webapp/export-files.ts";
import { parseSmokeArgs } from "../webapp/smoke-args.ts";
import { oversize } from "../webapp/site.ts";
import { bundleWorker, configOf, hashOf, planFiles, workerSource } from "../webapp/worker-file.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const WEB_DIR = path.join(ROOT, "webapp", "build", "web");
const WEB_E2E_DIR = path.join(ROOT, "webapp", "build", "web-e2e");
const TIMEOUT = 90_000;
const FIXTURE = "duo";
const SAVE = `save-e2e-${FIXTURE}`;
// The marker the update check adds to a page, so the new version can be told from the old one.
const MARKER = "<!-- smoke: a changed shell file -->";
const CHANGED_PAGE = "settings/index.html";

type Local = { dir: string; site: Site; overlay: Overlay };
type Run = { base: string; browser: Browser; context: BrowserContext; page: Page; log: Log; local: Local | null; seeded: boolean; failures: string[]; errors: string[] };
type Result = { name: string; verdict: "ok" | "FAIL" | "skipped"; detail?: string };

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function check(results: Result[], log: Log, name: string, run: () => Promise<string | void>): Promise<boolean> {
  try {
    const detail = await run();
    results.push({ name, verdict: "ok", ...(detail ? { detail } : {}) });
    log.debug(`ok       ${name}${detail ? ` (${detail})` : ""}`);
    return true;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, verdict: "FAIL", detail });
    log.error(`FAIL     ${name}: ${detail}`);
    return false;
  }
}

function skip(results: Result[], log: Log, name: string, why: string): void {
  results.push({ name, verdict: "skipped", detail: why });
  log.debug(`skipped  ${name}: ${why}`);
}

/** The config the build wrote at the head of the worker's file. */
export function configIn(source: string): SwConfig {
  const head = "const SW_CONFIG=";
  assert(source.startsWith(head), "the worker's file does not start with its config");
  return JSON.parse(source.slice(head.length, source.indexOf(";\n"))) as SwConfig;
}

async function workerConfig(base: string): Promise<SwConfig> {
  return configIn(await (await fetch(`${base}/${WORKER_FILE}`)).text());
}

async function open(page: Page, base: string, route: string, ready: string, timeout = TIMEOUT): Promise<void> {
  await page.goto(`${base}${route}`);
  await page.waitForSelector(`[data-testid="${ready}"]`, { timeout });
}

const text = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();

const cacheSizes = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(async () => {
    const sizes: Record<string, number> = {};
    for (const name of await caches.keys()) sizes[name] = (await (await caches.open(name)).keys()).length;
    return sizes;
  });

async function headers(run: Run): Promise<string> {
  const config = await workerConfig(run.base);
  const get = async (route: string) => (await fetch(`${run.base}${route}`)).headers;
  const worker = await get(`/${WORKER_FILE}`);
  assert(/no-cache/.test(worker.get("cache-control") ?? ""), `${WORKER_FILE} is cached: Cache-Control is "${worker.get("cache-control")}"`);
  const home = await get("/");
  assert(/no-cache|max-age=0/.test(home.get("cache-control") ?? ""), `the home page is cached: Cache-Control is "${home.get("cache-control")}"`);
  const hashed = config.shell.find((entry) => entry.path.startsWith("_expo/static/js/"));
  assert(hashed !== undefined, "the shell has no hashed script");
  assert(/immutable/.test((await get(`/${hashed.path}`)).get("cache-control") ?? ""), `${hashed.path} is not immutable`);
  for (const [route, found] of [[`/${WORKER_FILE}`, worker], ["/", home]] as const) {
    assert(found.get("cross-origin-embedder-policy") === "require-corp", `${route} has COEP ${found.get("cross-origin-embedder-policy")}`);
    assert(found.get("cross-origin-opener-policy") === "same-origin", `${route} has COOP ${found.get("cross-origin-opener-policy")}`);
  }
  return `${WORKER_FILE} and the pages are revalidated, ${hashed.path.split("/").pop()} is immutable`;
}

async function isolation(run: Run): Promise<string> {
  await open(run.page, run.base, "/", "campaign-list");
  assert(await run.page.evaluate(() => crossOriginIsolated), "crossOriginIsolated is false: expo-sqlite's synchronous calls would not work");
  assert(await run.page.evaluate(() => isSecureContext), "the page is not a secure context");
  return "isolated, and the app opened its database";
}

async function worker(run: Run): Promise<string> {
  const { page } = run;
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: TIMEOUT });
  const config = await workerConfig(run.base);
  const sizes = await cacheSizes(page);
  const shell = Object.keys(sizes).filter((name) => name.startsWith(SHELL_CACHE_PREFIX));
  assert(shell.length === 1 && shell[0] === config.shellCache, `the shell caches are [${shell.join(", ")}], not ${config.shellCache}`);
  assert(sizes[config.shellCache] === config.shell.length, `the shell cache holds ${sizes[config.shellCache]} files, the worker lists ${config.shell.length}`);
  return `${config.shell.length} shell files kept as ${config.shellCache}`;
}

async function offlineReload(run: Run): Promise<string> {
  const { page, context, base } = run;
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  assert(await page.evaluate(() => crossOriginIsolated), "the page is not cross-origin isolated when it opens from the cache");
  // Every page the app opens by its own path comes from the cache, as the deploy would answer it.
  const answers: string[] = [];
  for (const [route, status] of [["/settings", 200], ["/table/anything", 200], ["/no/such/page", 404]] as const) {
    const response = await page.goto(`${base}${route}`);
    assert(response?.status() === status, `${route} answered ${response?.status()} offline, not ${status}`);
    assert(response.headers()["cross-origin-embedder-policy"] === "require-corp", `${route} lost its COEP from the cache`);
    answers.push(`${route} ${status}`);
  }
  await page.goto(`${base}/`);
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  return `reloaded and opened with the network off, still isolated; ${answers.join(", ")}`;
}

// A small large file the shell does not hold: a colour profile of pdf.js when the build lists one, otherwise the first large file.
function sampleFile(config: SwConfig): string {
  const files = config.files.split("\n").filter(Boolean);
  const file = files.find((entry) => entry.endsWith(".icc")) ?? files[0];
  assert(file !== undefined, "the worker lists no large file");
  return `/${file}`;
}

async function largeFile(run: Run): Promise<string> {
  const { page, context, base } = run;
  const url = sampleFile(await workerConfig(base));
  await context.setOffline(false);
  const size = await page.evaluate(async (file) => (await (await fetch(file)).arrayBuffer()).byteLength, url);
  assert(size > 0, `${url} came back empty`);
  // The worker keeps the whole file after answering, in the background.
  await page.waitForFunction(async ([name, file]) => (await (await caches.open(name as string)).match(file as string)) !== undefined, [FILES_CACHE, url], { timeout: 20_000 });
  await context.setOffline(true);
  const answered = await page.evaluate(async (file) => {
    const whole = await fetch(file);
    const part = await fetch(file, { headers: { range: "bytes=0-9" } });
    return { status: whole.status, size: (await whole.arrayBuffer()).byteLength, rangeStatus: part.status, range: part.headers.get("content-range"), rangeSize: (await part.arrayBuffer()).byteLength, coep: whole.headers.get("cross-origin-embedder-policy") };
  }, url);
  assert(answered.status === 200 && answered.size === size, `${url} offline answered ${answered.status} with ${answered.size} bytes, not ${size}`);
  assert(answered.rangeStatus === 206 && answered.rangeSize === 10 && answered.range === `bytes 0-9/${size}`, `a range of ${url} answered ${answered.rangeStatus} ${answered.range} (${answered.rangeSize} bytes)`);
  assert(answered.coep === "require-corp", "a file from the cache lost its COEP");
  await context.setOffline(false);
  return `${url.split("/").pop()} (${size} bytes) kept whole, answers a range with a 206`;
}

// The seed route writes a save and opens its path only in a seeded export; any other says it works only in the e2e build.
async function isSeeded(run: Run): Promise<boolean> {
  try {
    await open(run.page, run.base, `/e2e/${FIXTURE}`, "campaign-path", 15_000);
    return true;
  } catch {
    return false;
  }
}

async function savedGame(run: Run): Promise<string> {
  const { page, context, base } = run;
  await context.setOffline(true);
  await open(page, base, `/e2e/${FIXTURE}`, "campaign-path");
  await open(page, base, `/table/${SAVE}`, "table");
  await page.waitForTimeout(4000);
  const touch = await page.evaluate(() => {
    const table = document.querySelector('[data-testid="table"]');
    return { table: table ? getComputedStyle(table).touchAction : null, callout: table ? getComputedStyle(table).getPropertyValue("-webkit-touch-callout") : null, page: getComputedStyle(document.documentElement).touchAction, bounce: getComputedStyle(document.body).overscrollBehaviorY };
  });
  assert(touch.table === "pan-x pan-y" && touch.page === "manipulation" && touch.bounce === "none", `the touch rules are ${JSON.stringify(touch)}, not pan-x pan-y on the table, manipulation on the page and no bounce`);
  const before = await text(page, "dock");
  assert(/Player 1/.test(before), `the table did not open on Player 1's turn: "${before.slice(0, 80)}"`);
  // The stage card's opening line is read first; then the planning phase ends (the button arms, and the second tap sends Pass).
  await page.getByText("Continue", { exact: true }).click({ timeout: 10_000 });
  await page.waitForTimeout(1000);
  await page.locator('[data-testid="table-pass"]').click();
  await page.waitForTimeout(600);
  await page.locator('[data-testid="table-pass"]').click();
  await page.waitForFunction(() => /Player 2/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), null, { timeout: 15_000 });
  // The move is copied to storage a moment after it is accepted.
  await page.waitForTimeout(2500);
  await page.reload();
  await page.waitForSelector('[data-testid="table"]', { timeout: TIMEOUT });
  await page.waitForTimeout(4000);
  const after = await text(page, "dock");
  assert(/Player 2/.test(after), `after a reload with the network off the table is on "${after.slice(0, 80)}", not Player 2's turn`);
  await context.setOffline(false);
  return "the seeded game opened offline, one move was accepted and was there after a reload";
}

const SCANS = "/assets/assets/scans/";
const BRIEFING = `/briefing/${SAVE}/a-shadow-of-the-past`;
const CAMPAIGN = "fellowship-of-the-ring";

const scanCount = (page: Page): Promise<number> =>
  page.evaluate(async ([name, folder]) => (await (await caches.open(name as string)).keys()).filter((request) => new URL(request.url).pathname.startsWith(folder as string)).length, [FILES_CACHE, SCANS]);

const scanSources = (page: Page, scope: string): Promise<string[]> =>
  page.evaluate(([id, folder]) => [...document.querySelectorAll(`[data-testid="${id}"] img`)].map((image) => (image as HTMLImageElement).src).filter((src) => new URL(src).pathname.startsWith(folder as string)), [scope, SCANS]);

// The question about pictures shows once, and its answer is there after a reload.
async function firstLaunch(run: Run): Promise<string> {
  const { page, base } = run;
  await page.waitForSelector('[data-testid="pictures-ask-play"]', { timeout: 20_000 });
  assert((await text(page, "pictures-ask-sentence")).includes("Card pictures stay on this device"), "the question does not say what it asks");
  assert((await page.locator('[data-testid="pictures-ask-everything"]').count()) === 1 && (await page.locator('[data-testid="pictures-ask-ask"]').count()) === 1, "the question lacks an answer");
  await page.locator('[data-testid="pictures-ask-play"]').click();
  await page.waitForSelector('[data-testid="pictures-ask-play"]', { state: "detached", timeout: 5000 });
  // The answer is copied to storage a moment after it is written.
  await page.waitForTimeout(2500);
  await open(page, base, "/", "campaign-list");
  await page.waitForTimeout(1500);
  assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the question came back after a reload");
  return "asked at the first launch, not again after a reload";
}

// Offline a card whose picture is not on the device is its text; back online the queue fills the cache for the briefing's scenario and the pictures appear with no reload.
async function pictures(run: Run): Promise<string> {
  const { page, context, base } = run;
  await context.setOffline(false);
  await open(page, base, `/e2e/${FIXTURE}`, "campaign-path");
  await page.evaluate(async ([name, folder]) => {
    const cache = await caches.open(name as string);
    for (const request of await cache.keys()) if (new URL(request.url).pathname.startsWith(folder as string)) await cache.delete(request);
  }, [FILES_CACHE, SCANS]);
  await context.setOffline(true);
  await open(page, base, BRIEFING, "briefing");
  await page.waitForSelector('[data-testid="briefing-offline-line"]', { timeout: 20_000 });
  const line = await text(page, "briefing-offline-line");
  assert(/^You are offline\. \d+ cards? will be drawn as text\.$/.test(line), `the offline line says "${line}"`);
  assert((await scanSources(page, "briefing-scenario-cards")).length === 0, "a picture is drawn offline that is not on the device");
  assert((await text(page, "briefing-campaign-card")).length > 0, "the campaign card's row is empty");
  await context.setOffline(false);
  await page.waitForSelector('[data-testid="briefing-scenario-cards"] img', { timeout: 30_000 });
  // The briefing's own thumbnails are two or three; the queue holds the rest of the scenario's cards.
  await page.waitForFunction(async ([name, folder]) => (await (await caches.open(name as string)).keys()).filter((request) => new URL(request.url).pathname.startsWith(folder as string)).length >= 12, [FILES_CACHE, SCANS], { timeout: 60_000 });
  const shown = (await scanSources(page, "briefing-scenario-cards"))[0];
  assert(shown !== undefined, "no picture came into the briefing");
  const kept = await scanCount(page);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('[data-testid="briefing-scenario-cards"] img', { timeout: TIMEOUT });
  assert((await scanSources(page, "briefing-scenario-cards")).includes(shown), "the card's picture is not drawn offline after the queue kept it");
  await context.setOffline(false);
  return `drawn as text offline (${line}); the queue kept ${kept} pictures with no reload, and the card shows its picture offline`;
}

// Remove deletes the campaign's pictures and nothing else: the save the briefing belongs to is still there.
async function removePictures(run: Run): Promise<string> {
  const { page, base } = run;
  await open(page, base, "/settings/saves", "app-settings-pictures");
  await page.waitForSelector(`[data-testid="pictures-row-${CAMPAIGN}"]`, { timeout: 10_000 });
  const before = await scanCount(page);
  assert(before > 0, "the Pictures page lists a campaign and the cache holds no picture");
  await page.locator(`[data-testid="pictures-remove-${CAMPAIGN}"]`).click();
  await page.locator(`[data-testid="pictures-confirm-${CAMPAIGN}"]`).click();
  await page.waitForFunction(async ([name, folder, count]) => (await (await caches.open(name as string)).keys()).filter((request) => new URL(request.url).pathname.startsWith(folder as string)).length < (count as number), [FILES_CACHE, SCANS, before], { timeout: 20_000 });
  // The deletes run one after another: the count is final when it stops falling.
  let after = await scanCount(page);
  for (let last = before; after < last; after = await scanCount(page)) {
    last = after;
    await page.waitForTimeout(700);
  }
  await open(page, base, `/path/${SAVE}`, "campaign-path");
  return `Remove deleted ${before - after} pictures; the save is still there`;
}

const DISCORD = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Discord/226.0";
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const PHONE = { width: 390, height: 844 };

// A page of a context of its own (its own storage, so a first launch), with a user agent; `use` runs, then the context is closed.
async function withBrowser(run: Run, userAgent: string, inPage: (page: Page) => Promise<string>): Promise<string> {
  const context = await run.browser.newContext({ userAgent, viewport: PHONE });
  try {
    const page = await context.newPage();
    watch(page, run);
    return await inPage(page);
  } finally {
    await context.close();
  }
}

// Nothing of the app is in the browser's storage: no snapshot file, no cache, no worker.
const storedAnything = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const found: string[] = [];
    const root = await navigator.storage.getDirectory();
    for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) found.push(`file ${name}`);
    for (const name of await caches.keys()) found.push(`cache ${name}`);
    for (const registration of await navigator.serviceWorker.getRegistrations()) found.push(`worker ${registration.scope}`);
    return found;
  });

// A link shared in Discord opens in Discord's own browser: the app sends the player out before it opens anything.
function inAppBrowser(run: Run): Promise<string> {
  return withBrowser(run, DISCORD, async (page) => {
    await page.goto(`${run.base}/`);
    await page.waitForSelector('[data-testid="browser-in-app"]', { timeout: TIMEOUT });
    const screen = await text(page, "browser-in-app");
    assert(/^Open in Chrome/.test(screen) && /inside Discord/.test(screen), `the in-app screen says "${screen.slice(0, 120)}"`);
    assert((await page.locator('[data-testid="campaign-list"]').count()) === 0, "the app opened inside an in-app browser");
    await page.waitForTimeout(4000);
    const stored = await storedAnything(page);
    assert(stored.length === 0, `an in-app browser saved ${stored.join(", ")}`);
    return "Discord's browser shows Open in Chrome and saves nothing";
  });
}

// A page served without the isolation headers cannot open expo-sqlite: the screen says so, and no error comes up.
async function cannotRun(run: Run): Promise<string> {
  const { local } = run;
  assert(local !== null, "no local site");
  const headersFile = new TextDecoder().decode(local.site.read("_headers") ?? new Uint8Array());
  assert(/Cross-Origin-Embedder-Policy/i.test(headersFile), "the export's _headers names no COEP");
  local.overlay.set("_headers", headersFile.split("\n").filter((line) => !/Cross-Origin-(Embedder|Opener)-Policy/i.test(line)).join("\n"));
  try {
    return await withBrowser(run, IPHONE_SAFARI, async (page) => {
      await page.goto(`${run.base}/`);
      await page.waitForSelector('[data-testid="browser-cannot-run"]', { timeout: TIMEOUT });
      assert(await page.evaluate(() => !crossOriginIsolated), "the page is isolated: the overlay did not drop the headers");
      const screen = await text(page, "browser-cannot-run");
      assert(/^This browser cannot run the app Open this address in Safari or Chrome\./.test(screen), `the screen says "${screen.slice(0, 120)}"`);
      assert((await page.locator('[data-testid="database-error"]').count()) === 0, "the error screen showed");
      assert((await page.locator('[data-testid="campaign-list"]').count()) === 0, "the app opened without isolation");
      return "a page without isolation shows This browser cannot run the app, and no error";
    });
  } finally {
    local.overlay.delete("_headers");
  }
}

// Safari on an iPhone in a tab: the steps come first, then the question about pictures; Not now stays gone; Settings has the steps again.
function iosInstall(run: Run): Promise<string> {
  return withBrowser(run, IPHONE_SAFARI, async (page) => {
    await page.goto(`${run.base}/`);
    await page.waitForSelector('[data-testid="install-not-now"]', { timeout: TIMEOUT });
    const steps = await text(page, "install-steps");
    assert(/Share/.test(steps) && /Add to Home Screen/.test(steps), `the steps say "${steps}"`);
    assert(/after a week away/.test(await text(page, "install-warning")), "the sheet does not warn about the week");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows with the install steps");
    await page.locator('[data-testid="install-not-now"]').click();
    await page.waitForSelector('[data-testid="pictures-ask-play"]', { timeout: 10_000 });
    assert((await page.locator('[data-testid="install-not-now"]').count()) === 0, "the steps stay after Not now");
    await page.locator('[data-testid="pictures-ask-play"]').click();
    await page.waitForSelector('[data-testid="campaign-list"]', { timeout: 10_000 });
    // The answers are copied to storage a moment after they are written.
    await page.waitForTimeout(2500);
    await open(page, run.base, "/settings/saves", "app-settings-install");
    await page.waitForTimeout(1500);
    assert((await page.locator('[data-testid="install-not-now"]').count()) === 0 && (await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "a sheet came back after a reload");
    await page.locator('[data-testid="app-settings-install-steps"]').click();
    await page.waitForSelector('[data-testid="install-not-now"]', { timeout: 5000 });
    return "the steps show before the pictures question, Not now goes on, a reload leaves them, Settings shows them again";
  });
}

async function backupTime(run: Run): Promise<string> {
  const { page, base } = run;
  await open(page, base, "/settings/saves", "app-settings-backup-time");
  const before = await text(page, "app-settings-backup-time");
  assert(before === "No backup yet", `before a backup the page says "${before}"`);
  await page.locator('[data-testid="app-settings-backup-make"]').click();
  await page.waitForSelector('[data-testid="app-settings-backup-said"]', { timeout: 20_000 });
  const after = await text(page, "app-settings-backup-time");
  assert(/^Last backup: \S/.test(after), `after a backup the page says "${after}"`);
  return `"${before}", then "${after}"`;
}

async function otherTab(run: Run): Promise<string> {
  const { context, base } = run;
  const second = await context.newPage();
  watch(second, run);
  await second.goto(`${base}/`);
  await second.waitForSelector('[data-testid="other-tab"]', { timeout: TIMEOUT });
  const title = await text(second, "other-tab");
  assert(/The app is open in another tab/.test(title), `the other-tab screen says "${title.slice(0, 80)}"`);
  assert((await second.locator('[data-testid="campaign-list"]').count()) === 0, "the second page opened the app beside the first");
  await run.page.close();
  await second.waitForSelector('[data-testid="campaign-list"]', { timeout: 30_000 });
  run.page = second;
  return "the second page shows the other-tab screen, and opened the app when the first closed";
}

/** The worker's file for the export with `changes` laid over it: what a deploy of a changed build serves. */
async function rebuiltWorker(local: Local, changes: Overlay): Promise<string> {
  for (const [file, content] of changes) local.overlay.set(file, content);
  const files = filesIn(local.dir).filter((file) => file.path !== WORKER_FILE && !local.overlay.has(file.path));
  const all = [...files, ...[...local.overlay.keys()].filter((file) => file !== WORKER_FILE).map((file) => ({ path: file, size: local.site.read(file)?.length ?? 0 }))];
  const pages = JSON.parse(new TextDecoder().decode(local.site.read("_expo/dynamic-routes.json") ?? new Uint8Array())) as string[];
  const code = await bundleWorker();
  const plan = planFiles(all, oversize(all), (file) => hashOf(local.site.read(file) ?? new Uint8Array()));
  return workerSource(code, configOf(code, plan, pages));
}

async function update(run: Run): Promise<string> {
  const { page, base, local } = run;
  assert(local !== null, "no local site");
  const before = await workerConfig(base);
  const original = new TextDecoder().decode(local.site.read(CHANGED_PAGE) ?? new Uint8Array());
  assert(original !== "", `${CHANGED_PAGE} is not in the export`);
  local.overlay.set(WORKER_FILE, await rebuiltWorker(local, new Map([[CHANGED_PAGE, `${original}${MARKER}`]])));
  const after = await workerConfig(base);
  assert(after.version !== before.version, "a changed shell file did not change the worker's version");
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  // The page asks for a newer worker when it comes to the front and every hour; here it is asked at once.
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((registration) => registration?.update()));
  await page.waitForSelector('[data-testid="update-ribbon"]', { timeout: 30_000 });
  const title = await text(page, "update-ribbon-title");
  assert(title === "A new version is ready", `the ribbon says "${title}"`);
  assert((await page.locator('[data-testid="update-ribbon-reload"]').count()) === 1, "the ribbon has no Reload");
  assert((await cacheSizes(page))[after.shellCache] === after.shell.length, "the new worker did not keep its shell while it waited");
  assert((await cacheSizes(page))[before.shellCache] === before.shell.length, "the running version lost its shell while the new worker waited");
  run.log.debug("the ribbon is up");
  await page.locator('[data-testid="update-ribbon-reload"]').click();
  await page.waitForFunction((version) => caches.keys().then((names) => names.length > 0 && names.every((name) => !name.startsWith("mep-shell-") || name === `mep-shell-${version}`)), after.version, { timeout: 30_000 });
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  assert((await page.locator('[data-testid="update-ribbon"]').count()) === 0, "the ribbon stays up after the reload");
  const served = await page.evaluate(async (file) => (await fetch(file)).text(), "/settings/");
  assert(served.includes(MARKER), "the reloaded page does not read the new version's files");
  return `ribbon shown, Reload moved the page from ${before.version} to ${after.version}`;
}

function watch(page: Page, run: Run): void {
  page.on("pageerror", (error) => run.errors.push(`page error: ${error.message.slice(0, 200)}`));
  page.on("console", (message) => {
    if (/content security policy/i.test(message.text())) run.errors.push(`CSP: ${message.text().slice(0, 200)}`);
  });
  page.on("requestfailed", (request) => {
    const url = new URL(request.url());
    // A card picture the device has not kept is the picture queue's work; every other file of the origin must come from the cache.
    if (url.origin === new URL(run.base).origin && run.context.pages().includes(page) && !url.pathname.startsWith("/assets/assets/scans/")) run.failures.push(`${url.pathname}: ${request.failure()?.errorText ?? "failed"}`);
  });
}

async function main(log: Log): Promise<void> {
  const defaultDir = existsSync(path.join(WEB_E2E_DIR, "index.html")) ? WEB_E2E_DIR : WEB_DIR;
  const { dir, url } = parseSmokeArgs(process.argv.slice(2), defaultDir);
  if (dir !== null && !existsSync(path.join(dir, WORKER_FILE))) throw new Error(`${dir} has no ${WORKER_FILE}: build it first (pnpm webapp build --e2e for the seeded export)`);
  let local: Local | null = null;
  let closeServer = (): void => undefined;
  let base = url ?? "";
  if (dir !== null) {
    const overlay: Overlay = new Map();
    const site = createSite(dir, overlay);
    const served = await serveSite(site);
    base = served.base;
    local = { dir, site, overlay };
    closeServer = () => void served.server.close();
  }
  const browser = await launchChromium();
  const results: Result[] = [];
  const started = performance.now();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const run: Run = { base, browser, context, page: await context.newPage(), log, local, seeded: false, failures: [], errors: [] };
    watch(run.page, run);
    await check(results, log, "headers", () => headers(run));
    if (!(await check(results, log, "isolation and the app opens", () => isolation(run)))) throw new Error("the app did not open; nothing else can run");
    await check(results, log, "the first launch asks how pictures come, once", () => firstLaunch(run));
    await check(results, log, "the service worker installs, controls and keeps the shell", () => worker(run));
    await check(results, log, "offline: reload, pages and routes", () => offlineReload(run));
    await check(results, log, "offline: a large file is kept whole and answers a range", () => largeFile(run));
    await check(results, log, "Saves says when the last backup was made", () => backupTime(run));
    // A plain export (not `pnpm webapp build --e2e`) has no seed route: the game check is skipped.
    run.seeded = await isSeeded(run);
    if (run.seeded) await check(results, log, "offline: a saved game opens and one move survives a reload", () => savedGame(run));
    else skip(results, log, "offline: a saved game opens and one move survives a reload", "the export is not seeded (pnpm webapp build --e2e)");
    if (run.seeded) {
      await check(results, log, "pictures: text offline, then the queue fills the cache with no reload", () => pictures(run));
      await check(results, log, "pictures: Remove deletes pictures and no save", () => removePictures(run));
    } else {
      skip(results, log, "pictures: text offline, then the queue fills the cache with no reload", "the export is not seeded (pnpm webapp build --e2e)");
      skip(results, log, "pictures: Remove deletes pictures and no save", "the export is not seeded (pnpm webapp build --e2e)");
    }
    await check(results, log, "an in-app browser is sent out and saves nothing", () => inAppBrowser(run));
    if (local) await check(results, log, "a page without isolation shows the cannot-run screen", () => cannotRun(run));
    else skip(results, log, "a page without isolation shows the cannot-run screen", "a deployed site cannot be served without its headers from here");
    await check(results, log, "Safari on an iPhone in a tab shows the install steps first", () => iosInstall(run));
    await check(results, log, "a second page shows the other-tab screen", () => otherTab(run));
    if (local) await check(results, log, "a rebuilt worker shows the ribbon and Reload moves to it", () => update(run));
    else skip(results, log, "a rebuilt worker shows the ribbon and Reload moves to it", "a deployed site cannot be rebuilt from here");
    await check(results, log, "no page error, no CSP violation, no file missing offline", async () => {
      assert(run.errors.length === 0, run.errors[0] ?? "");
      assert(run.failures.length === 0, `${run.failures.length} requests failed: ${run.failures.slice(0, 3).join(", ")}`);
    });
  } finally {
    await browser.close().catch(() => undefined);
    closeServer();
  }
  const failed = results.filter((result) => result.verdict === "FAIL");
  log.notice(`webapp smoke: ${results.filter((result) => result.verdict === "ok").length} of ${results.length} checks passed, ${results.filter((result) => result.verdict === "skipped").length} skipped, in ${duration(performance.now() - started)}`);
  if (failed.length > 0) throw new Error(`${failed.length} web app smoke check${failed.length === 1 ? "" : "s"} failed: ${failed.map((result) => result.name).join(", ")}`);
}

await runScript("webapp:smoke", main);
