// `pnpm browser run scripts/browser/online-spectators.ts --base http://127.0.0.1:8099 --net --out <dir>`: spectators against the local servers (docs/development.md, Playing a table live). Two players open a public table with
// Spectators on and deal; a third player lists it, taps Watch and follows a few moves. The spectator's table shows its marks, its dock and its menu; its hands are hidden while Open hands is off and shown once the players
// agree to turn it on. A player asks to turn Spectators off (the other agrees to nothing yet), opens the spectators list and removes the spectator; the removed player reads a plain sentence and cannot come back, by
// the list or by the table's link. The run reports what each page shows and writes PNGs of each screen. Each run signs in its own players (the local players' tokens are new at each start).
import type { BrowserContext, Page } from "playwright";

import type { App } from "./app.ts";
import { dockOf, has, passGate, signIn, startTable, step, SHORT, type Player, type Table } from "./online-live.ts";
import { seedLocalPlayers } from "../rooms/local-players.ts";

const WAIT = { timeout: 30000 };

const textOf = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();

async function settle(table: Table): Promise<void> {
  for (const page of [table.hostPage, table.guestPage]) {
    await page.waitForSelector('[data-testid="quest-advance"]', WAIT).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
    await page.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 }).catch(() => undefined);
  }
}

/** The spectator's page looks at the other seat's area through the dock's button and waits for the banner. */
async function look(page: Page): Promise<string> {
  await page.locator('[data-testid="online-watch-view"]').click({ timeout: 4000 }).catch(() => undefined);
  await page.waitForSelector('[data-testid="peek-text"]', WAIT).catch(() => undefined);
  await page.waitForTimeout(1200);
  return textOf(page, "peek-text");
}

async function lookBack(page: Page): Promise<void> {
  await page.locator('[data-testid="peek-back"]').click({ timeout: 3000 }).catch(() => undefined);
  await page.waitForTimeout(600);
}

/** The context's app theme set to Daylight through the settings screen (the app's default is Dark). */
async function lightTheme(app: App, context: BrowserContext): Promise<void> {
  const settings = await context.newPage();
  await settings.goto(new URL("/settings", app.base).toString());
  await settings.locator('[data-testid="pictures-ask-play"]').click({ timeout: 2500 }).catch(() => undefined);
  await app.tap(settings, "app-settings-open-look", 300);
  await app.tap(settings, "app-settings-theme-light", 300);
  await settings.close();
}

type KeptPost = { post: { scenarioId: string; names: string[]; link: string }; messageId: string; states: string[]; removed: boolean };

/** The spectate posts the bot double holds, or null when no double runs on the port. */
async function spectatePosts(say: (line: string) => void): Promise<KeptPost[] | null> {
  try {
    return (await (await fetch("http://localhost:8789/?spectates")).json()) as KeptPost[];
  } catch {
    say("no bot double on port 8789: the spectate post is not checked");
    return null;
  }
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const table = await startTable(app, say, ["Aragorn", "Gimli"], {
    shots: false,
    host: "dark",
    spectators: true,
    public: true,
    announce: true,
    stage: async (stage, page) => {
      if (stage !== "guest-lobby") return;
      say(`guest waiting room: "${await textOf(page, "online-spectate-post-line")}"`);
      await app.shot(page, "00-guest-lobby-posted");
    },
  });
  const { hostPage, guestPage } = table;
  await settle(table);
  // The local bot double (docs/development.md, Playing a table live) keeps the spectate post of the dealt game; without it the run says so and goes on.
  await hostPage.waitForTimeout(1500);
  const before = await spectatePosts(say);
  for (let i = 0; i < 2; i += 1) for (const page of [hostPage, guestPage]) await step(page, /^(Player \d|You) ·/.test(await dockOf(page)));

  // The third player lists the table in play and taps Watch.
  const [grima] = seedLocalPlayers(["Grima"]) as [Player];
  const third = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  await signIn(third, app.base, grima);
  await lightTheme(app, third);
  const page = await third.newPage();
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto(new URL("/online/public", app.base).toString());
  await page.locator('[data-testid="pictures-ask-play"]').click({ timeout: 1500 }).catch(() => undefined);
  await page.waitForSelector('[data-testid^="public-row-watch-"]', WAIT).catch(() => say("no Watch button on the list"));
  await app.shot(page, "01-list-watch");
  say(`list: ${await page.locator('[data-testid^="public-row-watch-"]').count()} Watch button(s)`);
  await page.locator('[data-testid^="public-row-watch-"]').first().click({ timeout: 4000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector('[data-testid="online-watching-mark"]', WAIT).catch(async () => say(`no table for the spectator: ${(await page.locator("body").innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").slice(0, 200)}`));
  await page.waitForTimeout(2000);
  if (await has(page, "quest-advance")) await passGate(page);
  say(`spectator: marks "${await textOf(page, "online-watch-marks")}" | dock "${await dockOf(page)}"`);
  await app.shot(page, "02-spectator-table-landscape");

  // The players move on; the spectator follows and sends nothing.
  for (let i = 0; i < 3; i += 1) for (const one of [hostPage, guestPage]) await step(one, /^(Player \d|You) ·/.test(await dockOf(one)));
  await page.waitForTimeout(1500);
  say(`spectator after moves: dock "${await dockOf(page)}"`);
  say(`players: host "${await dockOf(hostPage)}" | guest "${await dockOf(guestPage)}"`);

  // The spectator's own marks and menu on the desktop and in the dark theme (the context is dark).
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(1200);
  await app.shot(page, "03-spectator-table-desktop");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  await app.tap(page, "table-menu");
  say(`spectator menu: leave "${await textOf(page, "table-back")}" | hands row ${await has(page, "hands-open")} | resign row ${await has(page, "resign-open")} | spectators row ${await has(page, "spectators-open")}`);
  await app.shot(page, "04-spectator-menu");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);

  // Open hands off: both hands are hidden from the spectator, and nothing but a look.
  say(`hands off: spectator looks "${await look(page)}"`);
  await app.shot(page, "05-spectator-hands-hidden");
  await lookBack(page);

  // The players turn Open hands on; the spectator then sees the hands.
  await app.tap(hostPage, "table-menu");
  await app.tap(hostPage, "hands-open");
  await guestPage.waitForSelector('[data-testid="online-hands-agree"]', WAIT);
  await app.tap(guestPage, "online-hands-agree");
  await page.waitForTimeout(1800);
  say(`hands on: mark "${await textOf(page, "online-hands-mark")}" | spectator looks "${await look(page)}"`);
  await app.shot(page, "06-spectator-hands-open");
  await lookBack(page);

  // A second spectator in the dark theme reads the table, then taps Stop watching and is back on the list of scenarios.
  const [faramir] = seedLocalPlayers(["Faramir"]) as [Player];
  const fourth = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await signIn(fourth, app.base, faramir);
  const dark = await fourth.newPage();
  dark.on("dialog", (dialog) => void dialog.accept());
  await dark.goto(new URL("/online/public", app.base).toString());
  await dark.locator('[data-testid="pictures-ask-play"]').click({ timeout: 6000 }).catch(() => undefined);
  await dark.waitForSelector('[data-testid^="public-row-watch-"]', WAIT);
  await dark.locator('[data-testid^="public-row-watch-"]').first().click({ timeout: 4000 });
  await dark.setViewportSize({ width: 844, height: 390 });
  await dark.waitForSelector('[data-testid="online-watching-mark"]', WAIT).catch(() => say("the dark spectator saw no table"));
  await dark.waitForTimeout(2500);
  if (await has(dark, "quest-advance")) await passGate(dark);
  say(`dark spectator: marks "${await textOf(dark, "online-watch-marks")}"`);
  await app.shot(dark, "06b-spectator-dark");
  await app.tap(dark, "online-watch-stop");
  await dark.waitForTimeout(1500);
  say(`after Stop watching: url ${new URL(dark.url()).pathname} | watching mark ${await has(dark, "online-watching-mark")}`);
  await fourth.close();

  // A player turns Spectators off from the menu's sheet: the other player is asked, and the spectator is still here.
  await hostPage.setViewportSize({ width: 1280, height: 800 });
  await hostPage.waitForTimeout(800);
  await app.tap(hostPage, "table-menu");
  say(`players' menu row: "${await textOf(hostPage, "spectators-open")}"`);
  await app.shot(hostPage, "07a-players-menu-row");
  await hostPage.setViewportSize({ width: 844, height: 390 });
  await hostPage.waitForTimeout(600);
  await app.tap(hostPage, "spectators-open");
  await hostPage.waitForSelector('[data-testid="online-spectators-sheet"]', WAIT);
  say(`spectators sheet: ${await textOf(hostPage, "online-spectators-list")}`);
  await app.shot(hostPage, "07-players-spectators-list");
  await app.tap(hostPage, "online-spectators-switch");
  await guestPage.waitForSelector('[data-testid="online-spectators-agree"]', WAIT);
  say(`spectators off asked: host "${await dockOf(hostPage)}" | guest "${await dockOf(guestPage)}"`);
  await app.shot(guestPage, "08-spectators-asked-guest");
  await app.tap(guestPage, "online-spectators-keep");
  await hostPage.waitForTimeout(1200);
  say(`after keep: spectator still ${await has(page, "online-watching-mark")}`);

  // The host removes the spectator.
  await app.tap(hostPage, "table-menu");
  await app.tap(hostPage, "spectators-open");
  await hostPage.waitForSelector('[data-testid^="online-spectator-remove-"]', WAIT);
  await app.shot(hostPage, "09-players-list-with-remove");
  // The control arms on the first tap and removes on the second.
  await hostPage.locator('[data-testid^="online-spectator-remove-"]').first().click({ timeout: 4000 });
  await hostPage.locator('[data-testid^="online-spectator-remove-"]').first().click({ timeout: 4000 });
  await page.waitForSelector('[data-testid="online-table-line"]', WAIT).catch(() => say("the removed spectator saw no sentence"));
  say(`removed: "${await textOf(page, "online-table-line")}"`);
  await app.shot(page, "10-removed-sentence");
  await hostPage.waitForTimeout(800);
  say(`after removal the host's list: "${await textOf(hostPage, "online-spectators-list")}"`);
  await app.shot(hostPage, "11-players-list-empty");

  // The removed player tries again by the list and by the table's link.
  await page.goto(new URL("/online/public", app.base).toString());
  await page.waitForTimeout(1500);
  const again = await page.locator('[data-testid^="public-row-watch-"]').count();
  say(`list after removal: ${again} Watch button(s)`);
  if (again > 0) {
    await page.locator('[data-testid^="public-row-watch-"]').first().click({ timeout: 4000 });
    await page.waitForSelector('[data-testid="online-table-line"], [data-testid="online-watching-mark"]', WAIT).catch(() => undefined);
    await page.waitForTimeout(1500);
    say(`watching again by the list: mark ${await has(page, "online-watching-mark")} | line "${await textOf(page, "online-table-line")}"`);
  }
  await page.goto(new URL(new URL(table.link).pathname, app.base).toString());
  await page.waitForTimeout(3000);
  say(`by the link: mark ${await has(page, "online-watching-mark")} | line "${await textOf(page, "online-table-line")}"`);
  await app.shot(page, "12-removed-by-link");

  // The players turn Spectators off with both OKs: the bot double records the post edited to its closed state while the game goes on.
  if (!(await has(hostPage, "online-spectators-sheet"))) {
    await app.tap(hostPage, "table-menu");
    await app.tap(hostPage, "spectators-open");
  }
  await hostPage.waitForSelector('[data-testid="online-spectators-sheet"]', WAIT);
  await app.tap(hostPage, "online-spectators-switch");
  await guestPage.waitForSelector('[data-testid="online-spectators-agree"]', WAIT);
  await app.tap(guestPage, "online-spectators-agree");
  await hostPage.waitForTimeout(3000);
  await hostPage.locator('[data-testid="online-spectators-close"]').click({ timeout: 3000 }).catch(() => undefined);
  const off = await spectatePosts(say);
  if (off) say(`spectate post edited when Spectators went off: ${JSON.stringify(off.at(-1)?.states)} (never deleted: removed ${off.at(-1)?.removed === true})`);

  // The players end the game by resigning: the host asks and the guest agrees (a second tap), and the bot double records the post edited to the game's end.
  await app.tap(hostPage, "table-menu");
  await app.tap(hostPage, "resign-open");
  await app.tap(hostPage, "online-resign-sheet-confirm");
  await guestPage.waitForSelector('[data-testid="online-resign-agree"]', WAIT);
  await app.tap(guestPage, "online-resign-agree");
  await app.tap(guestPage, "online-resign-agree");
  await hostPage.waitForTimeout(3000);
  const after = await spectatePosts(say);
  if (before && after) say(`spectate post: ${before.length} kept at the deal, last one ${JSON.stringify(before.at(-1)?.post)} | states after the game ended: ${JSON.stringify(after.at(-1)?.states)} | no second post: ${after.length === before.length} (the double keeps the posts of every run)`);

  say(`problems host ${JSON.stringify(app.problems(hostPage))} guest ${JSON.stringify(app.problems(guestPage))} spectator ${JSON.stringify(app.problems(page))}`);
  await third.close();
  await table.second.close();
}
