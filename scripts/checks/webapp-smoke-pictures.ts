// The web app smoke's picture checks (webapp-smoke.ts; docs/architecture.md, Web app, Pictures): offline a briefing draws the cards whose pictures are not on the device as text and says how many, the
// queue then fills the cache with no reload, and Remove deletes the pictures of the group it names and no others. Both need an export that bundles card pictures (`pnpm assets scans` before
// `pnpm webapp build`): an export without them draws every card as text, online and offline, and shows no offline line, so the checks stop with that cause and not at a missing line.
import type { Page } from "playwright";

import { FILES_CACHE, OFFLINE_LIST_FILE } from "../../src/ui/web/offline-cache.ts";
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

const MB = 1024 * 1024;

/** The card pictures in the cache with each one's size in bytes, by path. The sizes are the build's own list (`offline-files.json`), which the Storage page counts with too. */
const scanSizes = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(async ([name, folder, listFile]) => {
    const list = (await (await fetch(`/${listFile as string}`)).json()) as { kinds: { pictures: { folder: string; files: Record<string, number> }[] } };
    const sizes = new Map<string, number>();
    for (const group of list.kinds.pictures) for (const [file, size] of Object.entries(group.files)) sizes.set(`/${group.folder}${file}`, size);
    const held: Record<string, number> = {};
    for (const request of await (await caches.open(name as string)).keys()) {
      const path = new URL(request.url).pathname;
      // A picture the list does not size counts as -1, which the check refuses: megabytes cannot be compared without it.
      if (path.startsWith(folder as string)) held[path] = sizes.get(path) ?? -1;
    }
    return held;
  }, [FILES_CACHE, SCANS, OFFLINE_LIST_FILE]);

const bytesOf = (sizes: Record<string, number>, paths: Iterable<string>): number => {
  let total = 0;
  for (const path of paths) total += sizes[path] ?? 0;
  return total;
};

/** The cache's pictures once two reads agree: a fetch already on the way may still land after a Pause or a Remove. */
async function settledSizes(page: Page, rest: number): Promise<Record<string, number>> {
  let sizes = await scanSizes(page);
  for (let last = -1; Object.keys(sizes).length !== last; sizes = await scanSizes(page)) {
    last = Object.keys(sizes).length;
    await page.waitForTimeout(rest);
  }
  return sizes;
}

// A size as the page writes it (src/screens/images/storage/plan.ts, sizeWords), in megabytes; "Under 1 MB" is 0.
function megabytes(words: string): number | null {
  if (/^under 1 MB$/i.test(words)) return 0;
  const mb = /^(\d+) MB$/.exec(words);
  if (mb) return Number(mb[1]);
  const gb = /^(\d+\.\d) GB$/.exec(words);
  return gb ? Number(gb[1]) * 1024 : null;
}

/**
 * The megabytes a Storage row's size line says the device holds: the part of "7 of 52 MB" or "0.4 of 1.2 GB", 0 for a row with nothing here ("52 MB to download"), and the whole for a row
 * that says one size ("148 MB", which a ready row says). Null for a missing row or a line in no form the page writes.
 */
function heldIn(size: string): number | null {
  if (size.endsWith(" to download")) return megabytes(size.slice(0, -" to download".length)) === null ? null : 0;
  const part = /^(\d+(?:\.\d)?) of (\d+(?:\.\d)?) (MB|GB)$/.exec(size);
  if (part) return Number(part[1]) * (part[3] === "GB" ? 1024 : 1);
  return megabytes(size);
}

async function sizeLine(page: Page, id: string): Promise<string> {
  return (await page.locator(`[data-testid="pictures-size-${id}"]`).count()) === 0 ? "" : text(page, `pictures-size-${id}`);
}

/** Waits until the row says it holds at least `least` megabytes, and fails with the line it says when it never does. */
async function waitHeld(page: Page, id: string, least: number): Promise<void> {
  let said = "";
  for (const end = Date.now() + 30_000; Date.now() < end; await page.waitForTimeout(250)) {
    said = await sizeLine(page, id);
    if ((heldIn(said) ?? -1) >= least) return;
  }
  assert(heldIn(said) !== null, `the size line of ${id} says "${said}", which is no size the Storage page writes ("7 of 52 MB", "52 MB to download", "148 MB", "Under 1 MB", "1.2 GB")`);
  assert(false, `the row ${id} never held ${least} MB: its size line says "${said}"`);
}

// The megabytes the Remove question says it frees ("This frees 61 MB.", "under 1 MB", "1.2 GB"), or null when it names none.
function freedIn(asked: string): number | null {
  const said = /This frees (under 1 MB|\d+ MB|\d+\.\d GB)\./.exec(asked);
  return said?.[1] === undefined ? null : megabytes(said[1]);
}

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

// Remove deletes the pictures of the campaign it names, while its queue is working where it still has work, keeps the pictures of another kept group, and touches no save. The page says
// megabytes and the cache holds files, so both sides are counted in bytes: each cached picture's size comes from the build's list, the one the page counts with.
export async function removePictures(run: Run, dir: string | null): Promise<string> {
  const { page, base } = run;
  assertBundled(dir);
  await open(page, base, "/settings/storage", "app-settings-storage");
  await page.waitForSelector(`[data-testid="pictures-row-${CAMPAIGN}"]`, { timeout: 10_000 });
  // The briefing check left the campaign with some pictures kept and its queue perhaps still running. It is paused while a second group downloads, so the pictures that land then are that
  // group's alone and the check knows them by their paths.
  await waitHeld(page, CAMPAIGN, 1);
  const pause = page.locator(`[data-testid="pictures-stop-${CAMPAIGN}"]`);
  const paused = (await pause.count()) > 0;
  if (paused) {
    await pause.click();
    await page.waitForSelector(`[data-testid="pictures-start-${CAMPAIGN}"]`, { timeout: 10_000 });
  }
  const first = await settledSizes(page, 500);
  await page.locator(`[data-testid="pictures-start-${OTHER}"]`).click();
  await waitHeld(page, OTHER, 1);
  await page.locator(`[data-testid="pictures-stop-${OTHER}"]`).click();
  // Paused, the row's button is Resume, which starts it again.
  await page.waitForSelector(`[data-testid="pictures-start-${OTHER}"]`, { timeout: 10_000 });
  assert((await text(page, `pictures-state-${OTHER}`)) === "Paused", `the paused group says "${await text(page, `pictures-state-${OTHER}`)}"`);
  const second = await settledSizes(page, 500);
  const others = Object.keys(second).filter((path) => !(path in first));
  const keptBytes = bytesOf(second, others);
  assert(others.length > 0 && keptBytes > 0, "the group to keep holds no picture");
  const keptLine = await sizeLine(page, OTHER);
  // The campaign goes on (Resume), so the Remove meets its queue at work where it still lacks pictures.
  if (paused) await page.locator(`[data-testid="pictures-start-${CAMPAIGN}"]`).click();
  const stateBefore = await text(page, `pictures-state-${CAMPAIGN}`);
  await page.locator(`[data-testid="pictures-remove-${CAMPAIGN}"]`).click();
  const asked = await text(page, `pictures-ask-${CAMPAIGN}`);
  assert(/^Remove the pictures of .+\? /.test(asked) && asked.includes(" Your games and decks stay."), `the Remove question says "${asked}"`);
  const freed = freedIn(asked);
  assert(freed !== null, `the Remove question names no space it frees ("This frees N MB."): "${asked}"`);
  // The question counted what it frees when it opened; the cache is read after, so a picture that landed between is in this read and the cache can only have lost more than the question said.
  const before = await scanSizes(page);
  const unsized = Object.keys(before).filter((path) => (before[path] ?? -1) < 0);
  assert(unsized.length === 0, `${OFFLINE_LIST_FILE} gives no size for ${unsized.length} cached pictures (${unsized[0] ?? ""}): megabytes cannot be compared`);
  await page.locator(`[data-testid="pictures-confirm-${CAMPAIGN}"]`).click();
  const removedRow = (): Promise<boolean> =>
    page.evaluate((row) => {
      const said = (id: string) => (document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null)?.innerText ?? "";
      return said(`pictures-size-${row}`).endsWith("to download") && said(`pictures-state-${row}`) === "Not downloaded";
    }, CAMPAIGN);
  await page.waitForFunction((row) => ((document.querySelector(`[data-testid="pictures-size-${row}"]`) as HTMLElement | null)?.innerText ?? "").endsWith("to download"), CAMPAIGN, { timeout: 20_000 });
  assert(await removedRow(), `the removed campaign says "${await text(page, `pictures-state-${CAMPAIGN}`)}" and "${await sizeLine(page, CAMPAIGN)}"`);
  // The queue has nothing left (the other group is stopped, the removed one is gone): the cache is final when two reads agree. A picture of the removed group that came back shows in the row.
  const left = await settledSizes(page, 700);
  assert(await removedRow(), `a picture of the removed campaign came back: its row says "${await text(page, `pictures-state-${CAMPAIGN}`)}" and "${await sizeLine(page, CAMPAIGN)}"`);
  const gone = Object.keys(before).filter((path) => !(path in left));
  const goneBytes = bytesOf(before, gone);
  assert(Math.round(goneBytes / MB) >= (freed ?? 0), `the question said Remove frees ${freed} MB, and the cache lost ${gone.length} pictures of ${Math.round(goneBytes / MB)} MB (${goneBytes} bytes)`);
  const lost = others.filter((path) => !(path in left));
  assert(lost.length === 0 && bytesOf(left, others) === keptBytes, `the other group held ${keptBytes} bytes in ${others.length} pictures and lost ${lost.length} of them (${lost[0] ?? ""})`);
  assert((await sizeLine(page, OTHER)) === keptLine, `the other group's row went from "${keptLine}" to "${await sizeLine(page, OTHER)}"`);
  await open(page, base, `/path/${SAVE}`, "campaign-path");
  return `Remove (the campaign said "${stateBefore}") took ${gone.length} pictures of ${Math.round(goneBytes / MB)} MB out of the cache (the question said ${freed} MB), and the ${others.length} pictures of the other group (${keptLine}) stayed; the save is still there`;
}
