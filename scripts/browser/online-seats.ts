// `pnpm browser run scripts/browser/online-seats.ts --base http://127.0.0.1:8099 --net --out <dir>`: leaving an online game in play, against the local servers (docs/development.md, Playing a table live). Three runs:
// "give": both players play a few moves, the guest opens the Leave sheet and stays, the host opens it (on a desktop-sized window too), gives the seat, the guest sees the seat given and continues two-handed, and the
// game opens as a standalone one on the guest's device and goes on. "stopped": the guest's digests are spoiled on the wire, so the two devices differ twice and the table stops; both players see the stopped table, the host
// continues alone and the game opens as a standalone one, and the guest continues alone too, which closes the room. "take": a week away cannot be waited for, so the guest's wire shows the host's seat away for nine days and the take-seat panel is shot; the take itself is the room's and the session's tests.
import type { Page } from "playwright";

import type { App } from "./app.ts";
import { barOf, dockOf, has, passGate, startTable, step, type Table } from "./online-live.ts";

const WAIT = { timeout: 40000 };

/** Waits until the page's address matches: the app changes its route without loading a page, so `waitForURL`'s load event is no sign. */
async function arrive(app: App, page: Page, at: RegExp, say: (line: string) => void): Promise<void> {
  await page.waitForFunction((source) => new RegExp(source).test(location.pathname), at.source, WAIT).catch(async (error: unknown) => {
    say(`did not arrive at ${at}: ${page.url()} | ${(await page.locator("body").innerText({ timeout: 800 }).catch(() => "")).replace(/\s+/g, " ").slice(0, 300)} | ${(await app.testIds(page)).join(" ")} | ${JSON.stringify(app.problems(page))}`);
    await app.shot(page, "debug-arrive");
    throw error;
  });
}

/** Both pages past the quest stage's screen and caught up with the room. */
async function settle(table: Table): Promise<void> {
  for (const page of [table.hostPage, table.guestPage]) {
    await page.waitForSelector('[data-testid="quest-advance"]', { timeout: 30000 }).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
    await page.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 }).catch(() => undefined);
  }
}

/** Plays `count` rounds of steps: each page takes the step its dock offers. Stops early when `until` says so. */
async function play(table: Table, count: number, until?: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    if (until && (await until())) return;
    for (const page of [table.hostPage, table.guestPage]) await step(page, /^(Player \d|You) ·/.test(await dockOf(page)));
  }
}

/** A standalone table opened from a game that left its room: its dock is there, past the quest stage's screen. */
async function opened(app: App, page: Page, say: (line: string) => void): Promise<void> {
  await page.waitForSelector('[data-testid="dock"], [data-testid="quest-advance"]', WAIT).catch(async (error: unknown) => {
    say(`no table: ${page.url()} | ${(await page.locator("body").innerText({ timeout: 800 }).catch(() => "")).replace(/\s+/g, " ").slice(0, 900)} | ${(await app.testIds(page)).join(" ")} | ${JSON.stringify(app.problems(page))}`);
    await app.shot(page, "debug-opened");
    throw error;
  });
  if (await has(page, "quest-advance")) await passGate(page);
  await page.waitForTimeout(1000);
}

async function openLeave(app: App, page: Page): Promise<void> {
  await app.tap(page, "table-menu");
  await app.tap(page, "table-back");
  await page.waitForSelector('[data-testid="online-leave-sheet"]', { timeout: 10000 });
  await page.waitForTimeout(500);
}

async function give(app: App, say: (line: string) => void): Promise<void> {
  const table = await startTable(app, say, ["Aragorn", "Gimli"], { shots: false, host: "light", guest: "dark" });
  const { hostPage, guestPage } = table;
  await settle(table);
  await play(table, 12);
  say(`give: host ${await dockOf(hostPage)} | guest ${await dockOf(guestPage)}`);

  // Stay at the table closes the sheet and leaves the table as it was; the guest's sheet is dark, the host's light.
  await openLeave(app, guestPage);
  await app.shot(guestPage, "20-leave-sheet-dark");
  await app.tap(guestPage, "online-leave-stay");
  await hostPage.setViewportSize({ width: 1280, height: 800 });
  await openLeave(app, hostPage);
  await app.shot(hostPage, "21-leave-sheet-desktop");
  await app.tap(hostPage, "online-leave-stay");
  await hostPage.setViewportSize({ width: 844, height: 390 });
  await openLeave(app, hostPage);
  await app.shot(hostPage, "22-leave-sheet-light");
  await app.tap(hostPage, "online-leave-give");
  await arrive(app, hostPage, /\/scenarios/, say);
  say(`give: host left to ${hostPage.url()}`);

  await guestPage.waitForSelector('[data-testid="online-given-continue"]', WAIT);
  await app.shot(guestPage, "23-seat-given-dark");
  say(`give: guest dock ${await dockOf(guestPage)}`);
  await app.tap(guestPage, "online-given-continue");
  await arrive(app, guestPage, /\/standalone\/table\//, say);
  await opened(app, guestPage, say);
  say(`give: guest now at ${guestPage.url()} | ${await barOf(guestPage)} | ${await dockOf(guestPage)}`);
  await app.shot(guestPage, "24-two-handed-table");
  // The game goes on on one device with both seats: moves of either seat are the guest's.
  for (let i = 0; i < 8; i += 1) await step(guestPage, true);
  say(`give: after moves ${await barOf(guestPage)} | ${await dockOf(guestPage)} | problems ${JSON.stringify(app.problems(guestPage))}`);
  await app.shot(guestPage, "25-two-handed-after-moves");
  await table.second.close();
}

// "take": the guest's view of the room shows the host's seat as away for nine days (the wire is changed, the room is not: the room would refuse the take), so the take-seat panel can be shot; the room's own answer is a refusal.
async function take(app: App, say: (line: string) => void): Promise<void> {
  const table = await startTable(app, say, ["Aragorn", "Gimli"], { shots: false, host: "light", guest: "light" });
  const { guestPage } = table;
  await settle(table);
  await play(table, 6);
  table.tamper.away = "Aragorn";
  await guestPage.reload();
  await guestPage.waitForTimeout(2500);
  if (await has(guestPage, "quest-advance")) await guestPage.mouse.click(660, 249);
  await guestPage.waitForTimeout(800);
  await guestPage.waitForSelector('[data-testid="online-take-seat"]', WAIT).catch(async () => say(`take: no offer: ${await dockOf(guestPage)}`));
  await app.shot(guestPage, "26-take-seat-light");
  say(`take: guest dock ${await dockOf(guestPage)}`);
}

async function stopped(app: App, say: (line: string) => void): Promise<void> {
  const table = await startTable(app, say, ["Boromir", "Faramir"], { shots: false, host: "dark", guest: "light" });
  const { hostPage, guestPage } = table;
  await settle(table);
  await play(table, 6);
  // From here the guest's digests are spoiled: the first difference is repaired by the host's state, the second stops the table.
  table.tamper.on = true;
  await play(table, 60, async () => (await has(hostPage, "online-stopped-continue")) && (await has(guestPage, "online-stopped-continue")));
  await hostPage.waitForSelector('[data-testid="online-stopped-continue"]', WAIT);
  await guestPage.waitForSelector('[data-testid="online-stopped-continue"]', WAIT);
  table.tamper.on = false;
  await app.shot(hostPage, "30-stopped-dark");
  await app.shot(guestPage, "31-stopped-light");
  say(`stopped: host ${await dockOf(hostPage)} | guest ${await dockOf(guestPage)}`);
  await app.tap(hostPage, "online-stopped-continue");
  await arrive(app, hostPage, /\/standalone\/table\//, say);
  await opened(app, hostPage, say);
  say(`stopped: host now at ${hostPage.url()} | ${await barOf(hostPage)} | ${await dockOf(hostPage)}`);
  await app.shot(hostPage, "32-continued-alone");
  for (let i = 0; i < 6; i += 1) await step(hostPage, true);
  say(`stopped: host after moves ${await barOf(hostPage)} | problems ${JSON.stringify(app.problems(hostPage))}`);
  await app.tap(guestPage, "online-stopped-continue");
  await arrive(app, guestPage, /\/standalone\/table\//, say);
  say(`stopped: guest now at ${guestPage.url()}`);
  await table.second.close();
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const which = process.env.ONLINE_SEATS ?? "both";
  if (which === "take") return take(app, say);
  if (which !== "stopped") await give(app, say);
  if (which !== "give") await stopped(app, say);
}
