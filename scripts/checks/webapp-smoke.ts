// `pnpm webapp smoke`: the web app checked in Chromium or WebKit end to end (docs/development.md, The web app on Cloudflare). It serves a built export (webapp/build/web, or `--dir <folder>`) the way Cloudflare does (scripts/webapp/asset-server.ts: the `_headers` file, the page routes and the 404 are
// the deploy's), or loads a deployed site (`--url <origin>`, which skips what needs the local files and a saved game). It prints only failures and a summary line; `--verbose` lists each check.
//   - the headers: the worker and the pages are asked about on every load, the hashed files stay, everything is isolated;
//   - the page is cross-origin isolated and the app opens;
//   - the service worker installs, controls the page and holds the whole shell;
//   - with the network off, a reload opens the app, still isolated; a page, a route with a parameter and an unknown path get the deploy's answers; a large file once seen is kept and answers a range;
//   - Restore brings a saved game in from a backup file (scripts/webapp/smoke-backup.ts, the `duo` fixture, set on the Saves page's file input), which then opens on the table with the network off; one move is accepted and is there after another reload;
//   - a second page of the same browser shows the other-tab screen and opens the app when the first closes;
//   - the first launch asks how pictures come, once;
//   - offline, a briefing whose pictures are not on the device draws those cards as text, says how many, and shows no error; online, the queue fills the cache for the scenario with no reload,
//     and the same card shows its picture offline;
//   - Remove on the Pictures page deletes pictures and no save;
//   - a rebuilt worker with one changed shell file shows the update ribbon, and Reload moves the page to the new version;
//   - a browser inside another app (a Discord user agent) shows "Open in Chrome" and saves nothing; a page served without isolation shows "This browser cannot run the app" and no error;
//     Safari on an iPhone in a tab shows the install steps before the pictures question, Not now reaches the app, stays gone after a reload, and Settings shows the steps again;
//     Chrome on Android shows the Android app notice before the pictures question, Download adds the downloading line and Close, Close reaches the question, a reload brings neither back, and Settings shows the row;
//   - the Saves page says "No backup yet", and the time once a backup is made; the table holds the page still (no pinch, no callout) and the page does not bounce.
// Flags: scripts/webapp/smoke-args.ts (`--browser webkit` runs the same checks on Playwright's WebKit, scripts/browser/webkit.ts; `--browser all` runs both side by side, smoke-all.ts; `--artifacts <dir>` saves a screenshot and the full text of each failed check, webapp-smoke-artifacts.ts). Needs the browsers (scripts/browser/chromium.ts); it is not part of `pnpm test`: the release job runs it on the export and on the deployed site.
import { existsSync } from "node:fs";
import path from "node:path";

import type { BrowserContext, Page } from "playwright";

import { FILES_CACHE, SHELL_CACHE_PREFIX, WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import type { SwConfig } from "../../webapp/sw/config.ts";
import { launchChromium } from "../browser/chromium.ts";
import { launchWebkit } from "../browser/webkit.ts";
import { duration, runScript, type Log } from "../log.ts";
import { createSite, serveSite, type Overlay, type Site } from "../webapp/asset-server.ts";
import { filesIn } from "../webapp/export-files.ts";
import { runAll } from "../webapp/smoke-all.ts";
import { parseSmokeArgs, WEBKIT_SKIPS } from "../webapp/smoke-args.ts";
import { openerFor, type OpenContext } from "./webapp-smoke-contexts.ts";
import { keepProblems, withPageFacts } from "./webapp-smoke-why.ts";
import { assert, isLargeFile, open, savedGeneration, Skipped, text, TIMEOUT } from "./webapp-smoke-kit.ts";
import { expectedFailure, trackOffline, type OfflineTracker } from "./webapp-smoke-offline.ts";
import { saveFailure } from "./webapp-smoke-artifacts.ts";
import { rejectionProbe } from "./webapp-smoke-diag.ts";
import { cancelledByLeaving, expectedPageError, pageErrorLine, SETTLE_MS, type ErrorRecord, type FailureRecord } from "./webapp-smoke-errors.ts";
import { bigFile } from "./webapp-smoke-big.ts";
import { explainLargeFile, fetchBoth } from "./webapp-smoke-large.ts";
import { pictures, removePictures } from "./webapp-smoke-pictures.ts";
import { androidNotice, backupTime, cannotRun, inAppBrowser, iosInstall } from "./webapp-smoke-browsers.ts";
import { BACKUP_NAME, SAVE } from "../webapp/smoke-backup-name.ts";
import { bundleWorker, configOf, hashOf, planFiles, workerSource } from "../webapp/worker-file.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const WEB_DIR = path.join(ROOT, "webapp", "build", "web");
// The marker the update check adds to a page, so the new version can be told from the old one.
const MARKER = "<!-- smoke: a changed shell file -->";
const CHANGED_PAGE = "settings/index.html";

type Local = { dir: string; site: Site; overlay: Overlay };
type Run = { base: string; openContext: OpenContext; context: BrowserContext; page: Page; log: Log; local: Local | null; restored: boolean; failures: FailureRecord[]; errors: string[]; pageErrors: ErrorRecord[]; offline: OfflineTracker };
type Result = { name: string; verdict: "ok" | "FAIL" | "skipped"; detail?: string };

// The checks this run leaves out, by name, with the reason (WEBKIT_SKIPS for WebKit).
let skips: ReadonlyMap<string, string> = new Map();
// The page a check that times out explains (webapp-smoke-why.ts): the run's current page, read when the check fails.
let pageNow: () => Page | undefined = () => undefined;
// Where a failed check's screenshot and text go (`--artifacts`), and the engine they are named for; null saves nothing.
let artifacts: { dir: string; engine: string } | null = null;
// The check that is running and when the run started, for the page errors' words (webapp-smoke-errors.ts).
let runningCheck = "";
const RUN_STARTED = performance.now();

async function keepFailure(name: string, detail: string): Promise<void> {
  if (artifacts) await saveFailure(artifacts.dir, artifacts.engine, name, detail, pageNow());
}

async function check(results: Result[], log: Log, name: string, run: () => Promise<string | void>): Promise<boolean> {
  const why = skips.get(name);
  if (why !== undefined) {
    skip(results, log, name, why);
    return true;
  }
  runningCheck = name;
  try {
    const detail = await run();
    results.push({ name, verdict: "ok", ...(detail ? { detail } : {}) });
    log.debug(`ok       ${name}${detail ? ` (${detail})` : ""}`);
    return true;
  } catch (error) {
    if (error instanceof Skipped) {
      skip(results, log, name, error.message);
      return true;
    }
    // The page is read, and its network recorded, before the network is put back: a goto that failed offline says so.
    const explained = await withPageFacts(error, pageNow());
    const detail = explained instanceof Error ? explained.message : String(explained);
    await keepFailure(name, detail);
    // A check that failed offline must not leave the network off for the checks that do not depend on it.
    await pageNow()?.context().setOffline(false).catch(() => undefined);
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
  // The worker keeps the whole file after answering, in the background: it is kept when the cache hands back all of its bytes, not when the entry first shows (a request in between is answered from half a write).
  await page.waitForFunction(
    async ([name, file, bytes]) => {
      try {
        const hit = await (await caches.open(name as string)).match(file as string);
        return hit !== undefined && (await hit.blob()).size === bytes;
      } catch {
        return false;
      }
    },
    [FILES_CACHE, url, size],
    { timeout: 20_000 },
  );
  await context.setOffline(true);
  const onLine = await page.evaluate(() => navigator.onLine);
  // Each fetch on its own, so a failure says which one the worker refused, and with what the page and its cache hold (webapp-smoke-large.ts).
  const fetched = await fetchBoth(page, url);
  const answered = {
    status: fetched.whole.ok ? fetched.whole.status : 0,
    size: fetched.whole.ok ? fetched.whole.bytes : -1,
    rangeStatus: fetched.range.ok ? fetched.range.status : 0,
    range: fetched.range.ok ? fetched.range.contentRange : null,
    rangeSize: fetched.range.ok ? fetched.range.bytes : -1,
    coep: fetched.whole.ok ? fetched.whole.coep : null,
  };
  const why = async (message: string): Promise<never> => {
    // TEMPORARY: the same two fetches again, to tell a refusal that passes from one that stays.
    const again: string[] = [];
    for (let at = 0; at < 3; at += 1) {
      await page.waitForTimeout(500);
      const next = await fetchBoth(page, url);
      again.push(`${next.whole.ok ? `${next.whole.status}/${next.whole.bytes}` : next.whole.error} + ${next.range.ok ? `${next.range.status}/${next.range.bytes}` : next.range.error}`);
    }
    throw new Error(`${message}\n  navigator.onLine was ${onLine} when the first fetch began\n  ${await explainLargeFile(page, url, FILES_CACHE, fetched)}\n  the fetches again, 0.5 s apart: ${again.join(" | ")}`);
  };
  if (!(answered.status === 200 && answered.size === size)) await why(`${url} offline answered ${answered.status} with ${answered.size} bytes, not ${size}`);
  if (!(answered.rangeStatus === 206 && answered.rangeSize === 10 && answered.range === `bytes 0-9/${size}`)) await why(`a range of ${url} answered ${answered.rangeStatus} ${answered.range} (${answered.rangeSize} bytes)`);
  if (answered.coep !== "require-corp") await why("a file from the cache lost its COEP");
  await context.setOffline(false);
  return `${url.split("/").pop()} (${size} bytes) kept whole, answers a range with a 206`;
}

// The saved game the checks after this one play comes in through the app's own Restore, from a backup file made from the `duo` fixture (smoke-backup.ts): the page's file input is given the
// file, Replace is confirmed, and the page reloads onto the restored games. The backup holds the picture settings the first launch left, so the question does not come back.
async function restoreSave(run: Run): Promise<string> {
  const { page, base } = run;
  const { smokeBackup } = await import("../webapp/smoke-backup.ts");
  await open(page, base, "/settings/saves", "app-settings-backup-choose");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 10_000 }), page.locator('[data-testid="app-settings-backup-choose"]').click()]);
  await chooser.setFiles({ name: BACKUP_NAME, mimeType: "application/octet-stream", buffer: Buffer.from(smokeBackup()) });
  await page.waitForSelector('[data-testid="app-settings-backup-confirm"]', { timeout: 10_000 });
  await page.locator('[data-testid="app-settings-backup-confirm"]').click();
  // The restore reloads the page once the rows are in storage; the page that opens says which file it restored.
  await page.waitForFunction((name) => (document.querySelector('[data-testid="app-settings-backup-said"]')?.textContent ?? "").startsWith(`Restored ${name}.`), BACKUP_NAME, { timeout: 30_000 });
  await open(page, base, `/path/${SAVE}`, "campaign-path");
  await page.waitForTimeout(1500);
  assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the question about pictures came back: Restore did not bring the settings of the backup");
  return `${BACKUP_NAME} was restored from the Saves page and its save opens on the campaign path`;
}

async function savedGame(run: Run): Promise<string> {
  const { page, context, base } = run;
  await context.setOffline(true);
  await open(page, base, `/path/${SAVE}`, "campaign-path");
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
  // The copies that follow the table opening are done when the generation stops moving; the move's own copy is the next one.
  let stored = await savedGeneration(page);
  for (let again = await savedGeneration(page); again !== stored; again = await savedGeneration(page)) {
    stored = again;
    await page.waitForTimeout(800);
  }
  await page.locator('[data-testid="table-pass"]').click();
  await page.waitForTimeout(600);
  await page.locator('[data-testid="table-pass"]').click();
  await page.waitForFunction(() => /Player 2/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), null, { timeout: 15_000 });
  // The move is copied to storage a moment after it is accepted (docs/architecture.md, Persistence): the reload waits for that copy, not for a guess of its time. A copy that never
  // lands is the app's fault and says so; a reload before it would lose the move on any page.
  const landed = await savedGeneration(page, (generation) => generation > stored, 30_000);
  assert(landed > stored, `the move was not copied to storage in 30 s (generation ${landed}, was ${stored})`);
  await page.reload();
  await page.waitForSelector('[data-testid="table"]', { timeout: TIMEOUT });
  await page.waitForFunction(() => /Player \d/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), null, { timeout: 30_000 });
  const after = await text(page, "dock");
  assert(/Player 2/.test(after), `after a reload with the network off the table is on "${after.slice(0, 80)}", not Player 2's turn (the move was in storage as generation ${landed})`);
  await context.setOffline(false);
  return "the restored game opened offline, one move was accepted and was there after a reload";
}

const MUSIC = "/assets/assets/music/";

// The table opened offline asked for its music and did not get it: no error was raised (the last check reads them), and when the network is back the page asks again and the worker keeps the file.
async function musicBack(run: Run): Promise<string> {
  const { page, context, base } = run;
  const config = await workerConfig(base);
  if (!config.files.split("\n").some((file) => `/${file}`.startsWith(MUSIC))) throw new Skipped("the export carries no music (pnpm webapp build --stand-in-audio bundles stand-ins)");
  assert((await page.locator('[data-testid="table"]').count()) === 1, "the table is not open");
  await context.setOffline(false);
  await page.waitForFunction(async ([name, folder]) => (await (await caches.open(name as string)).keys()).some((request) => new URL(request.url).pathname.startsWith(folder as string)), [FILES_CACHE, MUSIC], { timeout: 30_000 });
  return "no music offline and no error; the loop was asked for again when the network came back and is kept";
}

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
  const plan = planFiles(all, (file) => hashOf(local.site.read(file) ?? new Uint8Array()));
  return workerSource(code, configOf(code, plan, pages));
}

// What the page says of the worker that controls it and of the one that waits, and the caches: the facts an update check reports.
const updateFacts = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const mine = window as unknown as { __smokeOldPage?: boolean; __smokeControllerChanges?: number };
    const registration = await navigator.serviceWorker.getRegistration();
    const controller = navigator.serviceWorker.controller;
    const names = await caches.keys();
    const same = controller !== null && registration?.active?.scriptURL === controller.scriptURL;
    return [
      mine.__smokeOldPage ? "the old page" : "a new page",
      `controller ${controller ? controller.state : "none"}${controller && same ? ", the active worker" : ""}`,
      registration?.waiting || registration?.installing ? `a worker ${registration.waiting ? `waits (${registration.waiting.state})` : `installs (${registration.installing?.state})`}` : "no worker waits, none installs",
      `controllerchange events seen by this page ${mine.__smokeControllerChanges ?? 0}`,
      `caches ${names.join(", ")}`,
    ].join("; ");
  });

// TEMPORARY: a second rebuilt worker after the first took over, to see whether an update still goes through when the first worker's state stayed "activating".
async function updateAgain(run: Run): Promise<string> {
  const { page, local } = run;
  assert(local !== null, "no local site");
  const original = new TextDecoder().decode(local.site.read(CHANGED_PAGE) ?? new Uint8Array());
  local.overlay.set(WORKER_FILE, await rebuiltWorker(local, new Map([[CHANGED_PAGE, `${original}${MARKER}`]])));
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((registration) => registration?.update()));
  const ribbon = await page.waitForSelector('[data-testid="update-ribbon"]', { timeout: 30_000 }).then(() => true, () => false);
  const waiting = await page.evaluate(() => navigator.serviceWorker.getRegistration().then((registration) => `waiting ${registration?.waiting?.state}, installing ${registration?.installing?.state}, active ${registration?.active?.state}`));
  if (!ribbon) return `no ribbon in 30 s (${waiting})`;
  await page.evaluate(() => void ((window as unknown as { __smokeOldPage?: boolean }).__smokeOldPage = true));
  await page.locator('[data-testid="update-ribbon-reload"]').click();
  const reloaded = await page.waitForFunction(() => !(window as unknown as { __smokeOldPage?: boolean }).__smokeOldPage, null, { timeout: 30_000 }).then(() => true, () => false);
  if (!reloaded) return `the ribbon came up (${waiting}) but the page did not reload in 30 s: ${await updateFacts(page)}`;
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  return `the ribbon came up (${waiting}), Reload reloaded the page; ${await updateFacts(page)}; the controller's state over time: ${await stateOverTime(page)}`;
}

const stateOverTime = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const seen: string[] = [];
    const started = performance.now();
    let last = "";
    while (performance.now() - started < 30_000) {
      const registration = await navigator.serviceWorker.getRegistration();
      const now = `controller ${navigator.serviceWorker.controller?.state}, active ${registration?.active?.state}`;
      if (now !== last) seen.push(`+${((performance.now() - started) / 1000).toFixed(1)}s ${now}`);
      last = now;
      if (navigator.serviceWorker.controller?.state === "activated" && registration?.active?.state === "activated") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return seen.join("; ");
  });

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
  // The page the player sees must be told from the page after the reload: a marker on `window` goes with the page, and the controllerchange events this page gets are counted from outside.
  await page.evaluate(() => {
    const mine = window as unknown as { __smokeOldPage?: boolean; __smokeControllerChanges?: number };
    mine.__smokeOldPage = true;
    mine.__smokeControllerChanges = 0;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      mine.__smokeControllerChanges = (mine.__smokeControllerChanges ?? 0) + 1;
    });
  });
  await page.locator('[data-testid="update-ribbon-reload"]').click();
  // Reload tells the waiting worker to take over, and the page reloads when its controller changes, after its saves are in storage: the worker's activate can end before that, so the caches can hold the
  // new shell only while the old page is still there. The new page is the one without the marker.
  await page.waitForFunction((version) => caches.keys().then((names) => names.length > 0 && names.every((name) => !name.startsWith("mep-shell-") || name === `mep-shell-${version}`)), after.version, { timeout: 30_000 });
  const stillOld = await page.evaluate(() => (window as unknown as { __smokeOldPage?: boolean }).__smokeOldPage === true).catch(() => false);
  const reloaded = await page.waitForFunction(() => !(window as unknown as { __smokeOldPage?: boolean }).__smokeOldPage, null, { timeout: 30_000 }).then(() => true, () => false);
  if (!reloaded) throw new Error(`the page did not reload in 30 s after Reload: ${await updateFacts(page)}`);
  await page.waitForSelector('[data-testid="campaign-list"]', { timeout: TIMEOUT });
  assert((await page.locator('[data-testid="update-ribbon"]').count()) === 0, `the ribbon stays up after the reload: ${await updateFacts(page)}`);
  const facts = await updateFacts(page);
  assert(/, the active worker/.test(facts) && /no worker waits, none installs/.test(facts), `the reloaded page is not on one active worker: ${facts}`);
  run.log.debug(`after Reload: the caches held the new shell only while the old page was ${stillOld ? "still there" : "already gone"}; ${facts}`);
  const served = await page.evaluate(async (file) => (await fetch(file)).text(), "/settings/");
  assert(served.includes(MARKER), "the reloaded page does not read the new version's files");
  // TEMPORARY: how long the controller stays "activating" on this engine, from the page's own view of the worker.
  run.log.debug(`the controller's state over time: ${await stateOverTime(page)}`);
  return `ribbon shown, Reload moved the page from ${before.version} to ${after.version}`;
}

// What the browser checks read of the run (webapp-smoke-browsers.ts).
const shared = (run: Run) => ({ base: run.base, openContext: run.openContext, page: run.page, local: run.local, watch: (page: Page) => watch(page, run) });

function pathOf(page: Page): string {
  try {
    return new URL(page.url()).pathname;
  } catch {
    return "";
  }
}

function watch(page: Page, run: Run): void {
  keepProblems(page, () => run.offline.offline());
  // The moments this page was navigating or closing, for the last check's reading of "Context is stopped" (webapp-smoke-errors.ts).
  const leftAt: number[] = [];
  const leaving = () => void leftAt.push(Date.now());
  page.on("framenavigated", (frame) => frame === page.mainFrame() && leaving());
  page.on("request", (request) => request.isNavigationRequest() && request.frame() === page.mainFrame() && leaving());
  page.on("close", leaving);
  page.on("pageerror", (error) => {
    const line = pageErrorLine({ message: error.message, stack: error.stack, check: runningCheck, at: (performance.now() - RUN_STARTED) / 1000, path: pathOf(page), closed: page.isClosed() });
    run.pageErrors.push({ message: error.message, line, at: Date.now(), offline: run.offline.offlineWithin(SETTLE_MS), leftAt });
    run.log.debug(`SMOKE page error ${line.slice(0, 500)}`);
  });
  page.on("worker", (worker) => run.log.debug(`SMOKE worker ${worker.url().slice(0, 120)} [check "${runningCheck}"]`));
  page.on("console", (message) => {
    if (message.type() === "error") run.log.debug(`SMOKE console error ${message.text().slice(0, 200)} (${message.location().url.slice(-80)}:${message.location().lineNumber}) [check "${runningCheck}"]`);
    if (message.text().startsWith("SMOKE-PROBE")) run.log.debug(`${message.text().slice(0, 400)} [page ${pathOf(page)}, check "${runningCheck}"]`);
    if (/content security policy/i.test(message.text())) run.errors.push(`CSP: ${message.text().slice(0, 200)}`);
  });
  page.on("request", (request) => run.offline.started(request));
  page.on("requestfailed", (request) => {
    const url = new URL(request.url());
    // A card picture the device has not kept is the picture queue's work; every other file of the origin must come from the cache.
    // A large file the device does not hold (a music loop, a picture, a booklet) cannot come while its request is offline: that is expected, and the app is silent about it, even when the failure is
    // reported just after the network came back (webapp-smoke-offline.ts). A shell file, or a large file that failed with the network on the whole time, must come.
    const expected = expectedFailure({ scan: url.pathname.startsWith("/assets/assets/scans/"), largeFile: isLargeFile(url.pathname), start: run.offline.stampOf(request), now: run.offline.now() });
    if (url.origin === new URL(run.base).origin && run.context.pages().includes(page) && !expected) {
      const errorText = request.failure()?.errorText ?? "failed";
      run.failures.push({ line: `${url.pathname}: ${errorText}`, errorText, at: Date.now(), leftAt });
    }
  });
}

async function main(log: Log): Promise<void> {
  const { browser: asked, dir, url, persistent, artifacts: artifactsDir } = parseSmokeArgs(process.argv.slice(2), WEB_DIR);
  if (asked === "all") {
    // Both engines at the same time, each as its own run of this script (smoke-all.ts); this process only prints their reports.
    if (!(await runAll(process.argv.slice(2)))) throw new Error("the web app smoke failed in at least one browser");
    return;
  }
  const engine = asked;
  artifacts = artifactsDir === null ? null : { dir: artifactsDir, engine };
  skips = engine === "webkit" ? WEBKIT_SKIPS : new Map();
  if (dir !== null && !existsSync(path.join(dir, WORKER_FILE))) throw new Error(`${dir} has no ${WORKER_FILE}: build it first (pnpm webapp build first)`);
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
  // A browser that will not start (WebKit is not installed) must not leave the local server open: it would keep the process, and `--browser all`, waiting.
  const { open: openBare, closeAll } = await openerFor(engine, persistent, () => (engine === "webkit" ? launchWebkit() : launchChromium())).catch((error: unknown) => {
    closeServer();
    throw error;
  });
  // TEMPORARY: WebKit's contexts say which storage or worker call rejects, and when a page goes away (webapp-smoke-diag.ts).
  const openContext: OpenContext = async (options) => {
    const opened = await openBare(options);
    if (engine === "webkit") await opened.context.addInitScript(rejectionProbe);
    return opened;
  };
  const results: Result[] = [];
  const started = performance.now();
  let mainContext: (() => Promise<void>) | undefined;
  try {
    const opened = await openContext({ viewport: { width: 1280, height: 800 } }).catch((error: unknown) => {
      closeServer();
      throw error;
    });
    mainContext = opened.close;
    const { context } = opened;
    const run: Run = { base, openContext, context, page: opened.page, log, local, restored: false, failures: [], errors: [], pageErrors: [], offline: trackOffline(context) };
    pageNow = () => run.page;
    watch(run.page, run);
    await check(results, log, "headers", () => headers(run));
    if (!(await check(results, log, "isolation and the app opens", () => isolation(run)))) throw new Error("the app did not open; nothing else can run");
    await check(results, log, "the first launch asks how pictures come, once", () => firstLaunch(run));
    await check(results, log, "the service worker installs, controls and keeps the shell", () => worker(run));
    await check(results, log, "offline: reload, pages and routes", () => offlineReload(run));
    await check(results, log, "offline: a large file is kept whole and answers a range", () => largeFile(run));
    await check(results, log, "a file over the asset limit comes from the bucket, and a booklet opened once is kept", () => bigFile(run));
    await check(results, log, "Saves says when the last backup was made", () => backupTime(shared(run)));
    // Restore needs the page of a local export and the backup the smoke makes; a deployed site is checked without a saved game.
    const NEEDS_GAME = "a deployed site is checked without a saved game";
    if (local) run.restored = await check(results, log, "Restore brings a saved game in from a backup file", () => restoreSave(run));
    else skip(results, log, "Restore brings a saved game in from a backup file", NEEDS_GAME);
    const later = (name: string, work: () => Promise<string | void>) => (run.restored ? check(results, log, name, work) : Promise.resolve(skip(results, log, name, local ? "the restore failed" : NEEDS_GAME)));
    await later("offline: a saved game opens and one move survives a reload", () => savedGame(run));
    await later("audio: music that is not on the device is silent offline and comes when the network is back", () => musicBack(run));
    await later("pictures: text offline, then the queue fills the cache with no reload", () => pictures(run, run.local?.dir ?? null));
    await later("pictures: Remove deletes pictures and no save", () => removePictures(run, run.local?.dir ?? null));
    await check(results, log, "an in-app browser is sent out and saves nothing", () => inAppBrowser(shared(run)));
    if (local) await check(results, log, "a page without isolation shows the cannot-run screen", () => cannotRun(shared(run)));
    else skip(results, log, "a page without isolation shows the cannot-run screen", "a deployed site cannot be served without its headers from here");
    await check(results, log, "Safari on an iPhone in a tab shows the install steps first", () => iosInstall(shared(run)));
    await check(results, log, "Chrome on Android shows the Android app notice before the pictures question", () => androidNotice(shared(run)));
    await check(results, log, "a second page shows the other-tab screen", () => otherTab(run));
    if (local) await check(results, log, "a rebuilt worker shows the ribbon and Reload moves to it", () => update(run));
    else skip(results, log, "a rebuilt worker shows the ribbon and Reload moves to it", "a deployed site cannot be rebuilt from here");
    if (local && engine === "webkit") await check(results, log, "diag: a second update", () => updateAgain(run));
    await check(results, log, "no page error, no CSP violation, no file missing offline", async () => {
      assert(run.errors.length === 0, `${run.errors.length} CSP violations: ${run.errors.slice(0, 5).join(" | ")}`);
      const host = new URL(run.base).host;
      const faults = run.pageErrors.filter((record) => !expectedPageError(record, host, engine));
      assert(faults.length === 0, `${faults.length} page errors: ${faults.slice(0, 5).map((record) => record.line).join(" | ")}`);
      const missing = run.failures.filter((record) => !cancelledByLeaving(record, engine));
      assert(missing.length === 0, `${missing.length} requests failed: ${missing.slice(0, 3).map((record) => record.line).join(", ")}`);
    });
  } finally {
    await mainContext?.().catch(() => undefined);
    await closeAll();
    closeServer();
  }
  const failed = results.filter((result) => result.verdict === "FAIL");
  log.notice(`webapp smoke: ${results.filter((result) => result.verdict === "ok").length} of ${results.length} checks passed, ${results.filter((result) => result.verdict === "skipped").length} skipped, in ${duration(performance.now() - started)}`);
  if (failed.length > 0) throw new Error(`${failed.length} web app smoke check${failed.length === 1 ? "" : "s"} failed: ${failed.map((result) => result.name).join(", ")}`);
}

await runScript("webapp:smoke", main);
