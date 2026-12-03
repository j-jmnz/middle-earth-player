// The web app smoke's browser checks (webapp-smoke.ts; docs/architecture.md, Web app, Browsers): an in-app browser is sent out and saves nothing, a page without isolation shows the cannot-run
// screen and no error, Safari on an iPhone in a tab shows the install steps first, Chrome on Android shows the Android app notice first, and Saves says when the last backup was made. Each runs in a context of its own, with its own storage.
import type { Page } from "playwright";

import type { Overlay, Site } from "../webapp/asset-server.ts";
import type { OpenContext } from "./webapp-smoke-contexts.ts";
import { assert, open, snapshotHolds, snapshotUntilHolds, text, TIMEOUT, type SnapshotFacts, type SnapshotWait } from "./webapp-smoke-kit.ts";
import { explainingTimeout } from "./webapp-smoke-why.ts";

/** What these checks read of the smoke's run. */
export type Run = { base: string; openContext: OpenContext; page: Page; local: { site: Site; overlay: Overlay } | null; watch: (page: Page) => void };

const DISCORD = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Discord/226.0";
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const PHONE = { width: 390, height: 844 };

// A page of a context of its own (its own storage, so a first launch; webapp-smoke-contexts.ts), with a user agent; `inPage` runs, then the context is closed. A wait that times out says what the page shows.
async function withBrowser(run: Run, userAgent: string, inPage: (page: Page) => Promise<string>): Promise<string> {
  const { page, close } = await run.openContext({ userAgent, viewport: PHONE });
  try {
    run.watch(page);
    return await explainingTimeout(page, () => inPage(page));
  } finally {
    await close();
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

// A tap writes an answer to the app's settings, and the page copies them to storage a moment later. The tap is done when the newest whole snapshot file in storage holds the answer (`needle`, its JSON text):
// a copy that was already on its way when the tap came moves the generation without holding it, so the generation says nothing about the answer. Returns what storage held.
async function savedBy(page: Page, tap: () => Promise<unknown>, what: string, needle: string): Promise<SnapshotWait> {
  const before = (await snapshotHolds(page, needle)).generation;
  await tap();
  const facts = await snapshotUntilHolds(page, needle, 15_000, before);
  assert(facts.holds, `${what} was not in the stored copy of the settings in 15 s (${facts.files})`);
  return facts;
}

// The sheets that are on the page of a check that expects none after a reload, and what storage held before it and holds now, so a failure says which sheet and why.
async function sheetsAfterReload(page: Page, ids: readonly string[], needle: string, before: SnapshotFacts): Promise<void> {
  const up: string[] = [];
  for (const id of ids) if ((await page.locator(`[data-testid="${id}"]`).count()) > 0) up.push(id);
  if (up.length === 0) return;
  const now = await snapshotHolds(page, needle);
  const persisted = await page.evaluate(() => navigator.storage.persisted()).catch(() => null);
  throw new Error(`${up.join(" and ")} came back after a reload; the stored settings held the answer before it: ${before.holds} (${before.files}); after it: ${now.holds} (${now.files}); persisted ${persisted}`);
}

// A sheet that is gone is gone from the page, not hidden.
const gone = (page: Page, id: string): Promise<unknown> => page.waitForSelector(`[data-testid="${id}"]`, { state: "detached", timeout: 10_000 });

// The page has drawn what its stores say: two frames after a screen is up. The settings are read before the first screen renders, so a sheet that is going to show has shown by then.
const drawn = (page: Page): Promise<unknown> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

// A link shared in Discord opens in Discord's own browser: the app sends the player out before it opens anything.
export function inAppBrowser(run: Run): Promise<string> {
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
export async function cannotRun(run: Run): Promise<string> {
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
      assert(/^This browser cannot run the app Update your iPhone or iPad, then open this address in Safari\./.test(screen), `the screen says "${screen.slice(0, 120)}"`);
      assert((await page.locator('[data-testid="database-error"]').count()) === 0, "the error screen showed");
      assert((await page.locator('[data-testid="campaign-list"]').count()) === 0, "the app opened without isolation");
      return "a page without isolation shows This browser cannot run the app, and no error";
    });
  } finally {
    local.overlay.delete("_headers");
  }
}

// Safari on an iPhone in a tab: the steps show and the question about pictures never does (the tab's storage does not move to the Home Screen app); Not now stays gone; Settings has the steps again.
export function iosInstall(run: Run): Promise<string> {
  return withBrowser(run, IPHONE_SAFARI, async (page) => {
    await page.goto(`${run.base}/`);
    await page.waitForSelector('[data-testid="install-not-now"]', { timeout: TIMEOUT });
    const steps = await text(page, "install-steps");
    assert(/Share/.test(steps) && /Add to Home Screen/.test(steps), `the steps say "${steps}"`);
    assert(/after a week away/.test(await text(page, "install-warning")), "the sheet does not warn about the week");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows with the install steps");
    const held = await savedBy(page, () => page.locator('[data-testid="install-not-now"]').click(), "Not now", '"installNotNow":true');
    await page.waitForSelector('[data-testid="campaign-list"]', { timeout: 10_000 });
    assert((await page.locator('[data-testid="install-not-now"]').count()) === 0, "the steps stay after Not now");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows in an iPhone's browser tab");
    await open(page, run.base, "/settings/saves", "app-settings-install");
    await drawn(page);
    await sheetsAfterReload(page, ["install-not-now", "pictures-ask-play"], '"installNotNow":true', held);
    await page.locator('[data-testid="app-settings-install-steps"]').click();
    await page.waitForSelector('[data-testid="install-not-now"]', { timeout: 5000 });
    return `the steps show and no pictures question does, Not now goes on, a reload leaves them, Settings shows them again (the stored generation ${held.movedWithout ? "moved before the answer was in the file" : "moved with the answer"})`;
  });
}

// Chrome on Android: the notice recommends the app from the download and the pictures question waits; Download leaves the sheet up with the line that the file is downloading and Close in place of Stay;
// Close reaches the question; a reload brings neither back; Settings has the row.
export function androidNotice(run: Run): Promise<string> {
  return withBrowser(run, ANDROID_CHROME, async (page) => {
    // The download opens the release's address in a new tab: the smoke makes `window.open` do nothing, so no request leaves the page (a route on the context would, in WebKit, put every request of it, the
    // blob: worker of the saves included, through Playwright's interception).
    await page.context().addInitScript(() => {
      window.open = () => null;
    });
    await page.goto(`${run.base}/`);
    await page.waitForSelector('[data-testid="android-stay"]', { timeout: TIMEOUT });
    assert(/^The Android app plays faster and feels better than the web app\.$/.test(await text(page, "android-sentence")), "the notice does not recommend the app");
    assert(/Play Store/.test(await text(page, "android-file")), "the notice does not say the app comes as a file");
    assert(/does not have the games you play here/.test(await text(page, "android-warning")), "the notice does not say the app lacks the games");
    assert((await text(page, "android-stay")) === "Stay in the web app", "the quiet button does not say Stay in the web app");
    assert((await page.locator('[data-testid="android-downloading"]').count()) === 0, "the downloading line shows before Download");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows with the notice");
    await page.locator('[data-testid="android-get"]').click();
    await page.waitForSelector('[data-testid="android-downloading"]', { timeout: 5000 });
    assert(/^The file is downloading\. Open it, then let Chrome install it\.$/.test(await text(page, "android-downloading")), "the line after Download is wrong");
    assert((await text(page, "android-stay")) === "Close", "the quiet button does not read Close after Download");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows while the notice is up after Download");
    await savedBy(page, () => page.locator('[data-testid="android-stay"]').click(), "Close", '"androidNotNow":true');
    await gone(page, "android-stay");
    await page.waitForSelector('[data-testid="pictures-ask-play"]', { timeout: 10_000 });
    const held = await savedBy(page, () => page.locator('[data-testid="pictures-ask-play"]').click(), "the pictures answer", '"asked":true');
    await open(page, run.base, "/", "campaign-list");
    await drawn(page);
    await sheetsAfterReload(page, ["android-stay", "pictures-ask-play"], '"asked":true', held);
    await open(page, run.base, "/settings/saves", "app-settings-android");
    assert((await page.locator('[data-testid="app-settings-android-get"]').count()) === 1, "Saves has no Download for the Android app");
    assert((await text(page, "app-settings-android")).startsWith("Get the Android app"), "the Saves row is not titled Get the Android app");
    return "the notice shows first and no pictures question does, Download adds the downloading line and Close, Close reaches the question, a reload leaves both, Settings has the row";
  });
}

export async function backupTime(run: Run): Promise<string> {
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

