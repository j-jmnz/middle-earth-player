// The web app smoke's update check (webapp-smoke.ts; docs/architecture.md, Web app, Check): a rebuilt worker with one changed shell file shows the ribbon, and Reload moves the page to the new version.
import type { Page } from "playwright";

import { WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import type { SwConfig } from "../../webapp/sw/config.ts";
import type { Overlay, Site } from "../webapp/asset-server.ts";
import { filesIn } from "../webapp/export-files.ts";
import { bundleWorker, configOf, hashOf, planFiles, workerSource } from "../webapp/worker-file.ts";
import { assert, text, TIMEOUT } from "./webapp-smoke-kit.ts";

// The marker the update check adds to a page, so the new version can be told from the old one.
const MARKER = "<!-- smoke: a changed shell file -->";
const CHANGED_PAGE = "settings/index.html";

/** What the check reads of the smoke's run. */
export type UpdateRun = { base: string; page: Page; local: { dir: string; site: Site; overlay: Overlay } | null; log: { debug: (message: string) => void } };
type Local = NonNullable<UpdateRun["local"]>;

async function workerConfig(base: string): Promise<SwConfig> {
  const source = await (await fetch(`${base}/${WORKER_FILE}`)).text();
  const head = "const SW_CONFIG=";
  assert(source.startsWith(head), "the worker's file does not start with its config");
  return JSON.parse(source.slice(head.length, source.indexOf(";\n"))) as SwConfig;
}

const cacheSizes = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(async () => {
    const sizes: Record<string, number> = {};
    for (const name of await caches.keys()) sizes[name] = (await (await caches.open(name)).keys()).length;
    return sizes;
  });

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

export async function update(run: UpdateRun): Promise<string> {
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
  // A complete shell holds its files and its mark (SHELL_COMPLETE_KEY, webapp/sw/lifecycle.ts).
  assert((await cacheSizes(page))[after.shellCache] === after.shell.length + 1, "the new worker did not keep its shell while it waited");
  assert((await cacheSizes(page))[before.shellCache] === before.shell.length + 1, "the running version lost its shell while the new worker waited");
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
  return `ribbon shown, Reload moved the page from ${before.version} to ${after.version}`;
}

