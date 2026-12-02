// The web app smoke's browser checks (webapp-smoke.ts; docs/architecture.md, Web app, Browsers): an in-app browser is sent out and saves nothing, a page without isolation shows the cannot-run
// screen and no error, Safari on an iPhone in a tab shows the install steps first, Chrome on Android shows the Android app notice first, and Saves says when the last backup was made. Each runs in a context of its own, with its own storage.
import type { Browser, Page } from "playwright";

import type { Overlay, Site } from "../webapp/asset-server.ts";
import { assert, open, text, TIMEOUT } from "./webapp-smoke-kit.ts";

/** What these checks read of the smoke's run. */
export type Run = { base: string; browser: Browser; page: Page; local: { site: Site; overlay: Overlay } | null; watch: (page: Page) => void };

const DISCORD = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Discord/226.0";
const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const PHONE = { width: 390, height: 844 };

// A page of a context of its own (its own storage, so a first launch), with a user agent; `use` runs, then the context is closed.
async function withBrowser(run: Run, userAgent: string, inPage: (page: Page) => Promise<string>): Promise<string> {
  const context = await run.browser.newContext({ userAgent, viewport: PHONE });
  try {
    const page = await context.newPage();
    run.watch(page);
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
    await page.locator('[data-testid="install-not-now"]').click();
    await page.waitForSelector('[data-testid="campaign-list"]', { timeout: 10_000 });
    assert((await page.locator('[data-testid="install-not-now"]').count()) === 0, "the steps stay after Not now");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows in an iPhone's browser tab");
    // The answers are copied to storage a moment after they are written.
    await page.waitForTimeout(2500);
    await open(page, run.base, "/settings/saves", "app-settings-install");
    await page.waitForTimeout(1500);
    assert((await page.locator('[data-testid="install-not-now"]').count()) === 0 && (await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "a sheet came back after a reload");
    await page.locator('[data-testid="app-settings-install-steps"]').click();
    await page.waitForSelector('[data-testid="install-not-now"]', { timeout: 5000 });
    return "the steps show and no pictures question does, Not now goes on, a reload leaves them, Settings shows them again";
  });
}

// Chrome on Android: the notice recommends the app from the download and the pictures question waits; Stay in the web app reaches the question; a reload brings neither back; Settings has the row.
export function androidNotice(run: Run): Promise<string> {
  return withBrowser(run, ANDROID_CHROME, async (page) => {
    await page.goto(`${run.base}/`);
    await page.waitForSelector('[data-testid="android-stay"]', { timeout: TIMEOUT });
    assert(/plays faster and feels better than the web app/.test(await text(page, "android-sentence")), "the notice does not recommend the app");
    assert(/do not move to it by themselves/.test(await text(page, "android-warning")), "the notice does not say games stay here");
    assert((await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "the pictures question shows with the notice");
    await page.locator('[data-testid="android-stay"]').click();
    await page.waitForSelector('[data-testid="pictures-ask-play"]', { timeout: 10_000 });
    assert((await page.locator('[data-testid="android-stay"]').count()) === 0, "the notice stays after Stay in the web app");
    await page.locator('[data-testid="pictures-ask-play"]').click();
    // The answers are copied to storage a moment after they are written.
    await page.waitForTimeout(2500);
    await open(page, run.base, "/", "campaign-list");
    await page.waitForTimeout(1500);
    assert((await page.locator('[data-testid="android-stay"]').count()) === 0 && (await page.locator('[data-testid="pictures-ask-play"]').count()) === 0, "a sheet came back after a reload");
    await open(page, run.base, "/settings/saves", "app-settings-android");
    assert((await page.locator('[data-testid="app-settings-android-get"]').count()) === 1, "Saves has no Download for the Android app");
    return "the notice shows first and no pictures question does, Stay reaches the question, a reload leaves both, Settings has the row";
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

