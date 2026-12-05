// The web app smoke's picture checks (webapp-smoke.ts; docs/architecture.md, Web app, Pictures): offline a briefing draws the cards whose pictures are not on the device as text and says how many, the
// queue then fills the cache with no reload, and Remove deletes the pictures of the group it names and no others. Both need an export that bundles card pictures (`pnpm assets scans` before
// `pnpm webapp build`): an export without them draws every card as text, online and offline, and shows no offline line, so the checks stop with that cause and not at a missing line.
import type { Page } from "playwright";

import { FILES_CACHE } from "../../src/ui/web/offline-cache.ts";
import { filesIn } from "../webapp/export-files.ts";
import { SAVE } from "../webapp/smoke-backup-name.ts";
import { assert, open, text } from "./webapp-smoke-kit.ts";
import { goOffline, goOnline, type SettleRun } from "./webapp-smoke-settle.ts";

const SCANS = "/assets/assets/scans/";
const BRIEFING = `/briefing/${SAVE}/a-shadow-of-the-past`;
const CAMPAIGN = "fellowship-of-the-ring";
// A small cycle that shares no picture with the briefing's campaign: its group is the one Remove must leave alone.
const OTHER = "the-dark-of-mirkwood";

/** What these checks read of the smoke's run. */
type Run = SettleRun;

const scanUrls = (page: Page): Promise<string[]> =>
  page.evaluate(async ([name, folder]) => (await (await caches.open(name as string)).keys()).map((request) => new URL(request.url).pathname).filter((path) => path.startsWith(folder as string)), [FILES_CACHE, SCANS]);

const scanCount = async (page: Page): Promise<number> => (await scanUrls(page)).length;

const scanSources = (page: Page, scope: string): Promise<string[]> =>
  page.evaluate(([id, folder]) => [...document.querySelectorAll(`[data-testid="${id}"] img`)].map((image) => (image as HTMLImageElement).src).filter((src) => new URL(src).pathname.startsWith(folder as string)), [scope, SCANS]);

/** The megabytes a Storage row says the device holds ("7 of 52 MB"), 0 for a row with nothing here ("52 MB to download"), null for a row that is whole ("Ready offline") or missing. */
async function heldOn(page: Page, id: string): Promise<number | null> {
  if ((await page.locator(`[data-testid="pictures-size-${id}"]`).count()) === 0) return null;
  const size = await text(page, `pictures-size-${id}`);
  if (size.endsWith("to download")) return 0;
  const said = /^(\d+) of \d+ MB/.exec(size);
  return said ? Number(said[1]) : null;
}

const waitHeld = (page: Page, id: string, least: number): Promise<unknown> =>
  page.waitForFunction(([row, count]) => {
    const said = /^(\d+) of \d+ MB/.exec((document.querySelector(`[data-testid="pictures-size-${row}"]`) as HTMLElement | null)?.innerText ?? "");
    return said !== null && Number(said[1]) >= (count as number);
  }, [id, least], { timeout: 30_000 });

/** Stops a check that needs the export's pictures when the export bundles none. */
function assertBundled(dir: string | null): number {
  assert(dir !== null, "the picture checks need a local export");
  const count = filesIn(dir).filter((file) => file.path.startsWith(SCANS.slice(1))).length;
  assert(count > 0, "the export bundles no card pictures (run pnpm assets scans before pnpm webapp build): every card is text, so there is no offline line to see and nothing to remove");
  return count;
}

// Offline a card whose picture is not on the device is its text; back online the queue fills the cache for the briefing's scenario and the pictures appear with no reload.
export async function pictures(run: Run, dir: string | null): Promise<string> {
  const { page, base } = run;
  assertBundled(dir);
  await goOnline(run, "pictures");
  await open(page, base, `/path/${SAVE}`, "campaign-path");
  await page.evaluate(async ([name, folder]) => {
    const cache = await caches.open(name as string);
    for (const request of await cache.keys()) if (new URL(request.url).pathname.startsWith(folder as string)) await cache.delete(request);
  }, [FILES_CACHE, SCANS]);
  const settledFirst = await goOffline(run, "briefing");
  await open(page, base, BRIEFING, "briefing");
  await page.waitForSelector('[data-testid="briefing-offline-line"]', { timeout: 20_000 });
  const line = await text(page, "briefing-offline-line");
  assert(/^You are offline\. \d+ cards? will be drawn as text\.$/.test(line), `the offline line says "${line}"`);
  assert((await scanSources(page, "briefing-scenario-cards")).length === 0, "a picture is drawn offline that is not on the device");
  assert((await text(page, "briefing-campaign-card")).length > 0, "the campaign card's row is empty");
  await goOnline(run, "briefing");
  await page.waitForSelector('[data-testid="briefing-scenario-cards"] img', { timeout: 30_000 });
  // The briefing's own thumbnails are two or three; the queue holds the rest of the scenario's cards.
  await page.waitForFunction(async ([name, folder]) => (await (await caches.open(name as string)).keys()).filter((request) => new URL(request.url).pathname.startsWith(folder as string)).length >= 12, [FILES_CACHE, SCANS], { timeout: 60_000 });
  const shown = (await scanSources(page, "briefing-scenario-cards"))[0];
  assert(shown !== undefined, "no picture came into the briefing");
  // The picture on the screen can come from the network before the worker has kept it: the check goes offline only when the cache holds it.
  await page.waitForFunction(async ([name, address]) => (await (await caches.open(name as string)).match(new URL(address as string).pathname)) !== undefined, [FILES_CACHE, shown], { timeout: 30_000 });
  const kept = await scanCount(page);
  const settledSecond = await goOffline(run, "briefing after the queue");
  await page.reload();
  // The briefing has two or three thumbnails, and each mounts its picture when it is ready: the check waits for the kept one, not for the first.
  const drawn = await page
    .waitForFunction(([id, address]) => [...document.querySelectorAll(`[data-testid="${id}"] img`)].some((image) => (image as HTMLImageElement).src === address), ["briefing-scenario-cards", shown], { timeout: 90_000 })
    .then(() => true, () => false);
  assert(drawn, "the card's picture is not drawn offline after the queue kept it");
  await goOnline(run, "briefing after the queue");
  return `drawn as text offline (${line}); the queue kept ${kept} pictures with no reload, and the card shows its picture offline; ${settledFirst}; ${settledSecond}`;
}

// Remove deletes the pictures of the campaign it names while the queue is still working, keeps the pictures of another kept group, and touches no save. The Storage rows say what each
// group holds in megabytes, from the cache itself, so the check reads them before and after and counts the cache's pictures beside them.
export async function removePictures(run: Run, dir: string | null): Promise<string> {
  const { page, base } = run;
  assertBundled(dir);
  await open(page, base, "/settings/storage", "app-settings-storage");
  await page.waitForSelector(`[data-testid="pictures-row-${CAMPAIGN}"]`, { timeout: 10_000 });
  // The briefing check left the campaign's queue running with some pictures kept. A second group gets a megabyte of pictures and is paused, so what it holds stays put while Remove runs.
  await waitHeld(page, CAMPAIGN, 1);
  await page.locator(`[data-testid="pictures-start-${OTHER}"]`).click();
  await waitHeld(page, OTHER, 1);
  await page.locator(`[data-testid="pictures-stop-${OTHER}"]`).click();
  // Paused, the row's button is Resume, which starts it again.
  await page.waitForSelector(`[data-testid="pictures-start-${OTHER}"]`, { timeout: 10_000 });
  assert((await text(page, `pictures-state-${OTHER}`)) === "Paused", `the paused group says "${await text(page, `pictures-state-${OTHER}`)}"`);
  // A fetch of that group already on the way may still land: its count is final when two reads agree.
  let kept = (await heldOn(page, OTHER)) ?? -1;
  for (let again = -1; kept !== again; kept = (await heldOn(page, OTHER)) ?? -1) {
    again = kept;
    await page.waitForTimeout(500);
  }
  const removed = await heldOn(page, CAMPAIGN);
  assert(removed !== null && removed > 0, `the campaign to remove holds ${removed} MB`);
  assert(kept > 0, "the group to keep holds no picture");
  const before = new Set(await scanUrls(page));
  await page.locator(`[data-testid="pictures-remove-${CAMPAIGN}"]`).click();
  const asked = await text(page, `pictures-ask-${CAMPAIGN}`);
  assert(/^Remove the pictures of .+\? This frees (\d+ MB|Under 1 MB|\d+\.\d GB)\. Your games and decks stay\./.test(asked), `the Remove question says "${asked}"`);
  await page.locator(`[data-testid="pictures-confirm-${CAMPAIGN}"]`).click();
  await page.waitForFunction((row) => ((document.querySelector(`[data-testid="pictures-size-${row}"]`) as HTMLElement | null)?.innerText ?? "").endsWith("to download"), CAMPAIGN, { timeout: 20_000 });
  assert((await text(page, `pictures-state-${CAMPAIGN}`)) === "Not downloaded", `the removed campaign says "${await text(page, `pictures-state-${CAMPAIGN}`)}"`);
  // The queue has nothing left (the other group is stopped, the removed one is gone): the cache is final when two counts agree. A picture of the removed group that came back would show here.
  let after = await scanCount(page);
  for (let last = -1; after !== last; after = await scanCount(page)) {
    last = after;
    await page.waitForTimeout(700);
  }
  assert((await heldOn(page, CAMPAIGN)) === 0, "a picture of the removed campaign came back");
  assert((await heldOn(page, OTHER)) === kept, `the pictures of the other group went from ${kept} MB to ${await heldOn(page, OTHER)} MB`);
  // Other screens ask for pictures of their own (a scene, a card in view), so the cache may hold more than the two groups; what Remove must do is take the campaign's out of it.
  const left = new Set(await scanUrls(page));
  const gone = [...before].filter((url) => !left.has(url)).length;
  // A megabyte is at least one picture: a row that held megabytes and a cache that lost no picture do not agree.
  assert(gone >= removed, `the campaign held ${removed} MB and Remove took ${gone} pictures out of the cache`);
  await open(page, base, `/path/${SAVE}`, "campaign-path");
  return `Remove took ${gone} pictures out of the cache (the campaign held ${removed} MB), and the ${kept} MB of the other group stayed; the save is still there`;
}
