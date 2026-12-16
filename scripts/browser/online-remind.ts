// `pnpm browser run scripts/browser/online-remind.ts --base http://127.0.0.1:8098 --net --out <dir>`: Remind on Discord against the local servers (docs/development.md, Playing a table live). The account server runs with the local
// bot double (scripts/rooms/local-bot) bound as BOT, which keeps each reminder it is handed, so the run reads the message the bot would send. Two players sit at a table: Aragorn has a Discord sign-in, Gimli has none; both turned the switch on.
// While Aragorn waits, Remind on Discord is refused in the words for a player with no Discord. While Gimli waits, the button is on the table's dock and on the Online tables row; a tap sends one reminder (the bot double holds it),
// the button then reads Reminder sent with the next time; a second tap after a reload is refused with the time; the take-seat panel shows the button beside Take the seat; Aragorn turns reminders off in Settings and the button then
// reads "cannot get reminders". Settings, Online play shows the switch for each player. The run writes PNGs (phone light and dark, a desktop window) and reports what each page shows.
import type { Page } from "playwright";

import type { App } from "./app.ts";
import { dockOf, has, passGate, startTable, step, SHORT } from "./online-live.ts";

const WAIT = { timeout: 30000 };
const BOT = "http://localhost:8789/";

const textOf = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();

async function kept(): Promise<unknown[]> {
  return (await (await fetch(BOT)).json()) as unknown[];
}

/** Steps both pages until `page` waits for the other (its dock shows Remind on Discord). */
async function until(page: Page, pages: Page[]): Promise<boolean> {
  for (let round = 0; round < 40; round += 1) {
    if (await has(page, "online-remind")) return true;
    for (const one of pages) {
      if (await has(one, "online-remind")) continue;
      if (await has(one, "quest-advance")) await passGate(one);
      else await step(one, /^(Player \d|You) ·/.test(await dockOf(one)));
    }
  }
  return has(page, "online-remind");
}

/** The table's page loaded again: the pictures question, then the quest screen's Continue when it shows. */
async function reopen(page: Page, url: string, ready: string): Promise<void> {
  await page.goto(url);
  await page.locator('[data-testid="pictures-ask-play"]').click({ timeout: 1500 }).catch(() => undefined);
  await page.waitForSelector(`[data-testid="quest-advance"], [data-testid="${ready}"]`, WAIT).catch(() => undefined);
  if (await has(page, "quest-advance")) await passGate(page);
  await page.waitForSelector(`[data-testid="${ready}"]`, WAIT).catch(() => undefined);
  await page.waitForTimeout(1200);
}

async function settings(app: App, page: Page, shot: string): Promise<string> {
  await page.goto(new URL("/settings", app.base).toString());
  await page.locator('[data-testid="pictures-ask-play"]').click({ timeout: 1500 }).catch(() => undefined);
  await app.tap(page, "app-settings-open-online", 500).catch(() => undefined);
  await page.waitForSelector('[data-testid="app-settings-online-remind"]', WAIT).catch(() => undefined);
  await page.waitForTimeout(800);
  await app.shot(page, shot);
  return textOf(page, "app-settings-page-online");
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const table = await startTable(app, say, ["Aragorn", "Gimli"], { shots: false, host: "dark", guest: "light", discord: [true, false] });
  const { hostPage, guestPage } = table;
  // The switch is off until a player turns it on: both players do, Gimli too, to reach the sentence for a player with no Discord sign-in.
  for (const player of [table.host, table.guest]) await fetch("http://localhost:8787/profile/remind", { method: "PUT", headers: { authorization: `Bearer ${player.token}`, "content-type": "application/json" }, body: JSON.stringify({ on: true }) });
  // The bot double lives as long as the local server, so a run counts what it adds.
  const before = (await kept()).length;
  const tableUrl = new URL(new URL(table.link).pathname, app.base).toString();
  for (const page of [hostPage, guestPage]) {
    await page.waitForSelector('[data-testid="quest-advance"]', WAIT).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
  }

  // Aragorn (host, Discord) waits: Gimli has no Discord sign-in, so the bot cannot reach Gimli.
  if (await until(hostPage, [hostPage, guestPage])) {
    say(`host waits: dock "${await dockOf(hostPage)}"`);
    await app.shot(hostPage, "01-remind-dock-host-dark");
    await hostPage.locator('[data-testid="online-remind"]').click({ timeout: 4000 });
    await hostPage.waitForTimeout(1500);
    say(`host after tap: dock "${await dockOf(hostPage)}"`);
    await app.shot(hostPage, "02-remind-no-discord-dark");
  } else say("the host never waited");
  say(`the host's tap added ${(await kept()).length - before} reminder(s)`);

  // Gimli (guest) waits: the dock's button, then the All tables list's row with its own button.
  if (!(await until(guestPage, [hostPage, guestPage]))) say("the guest never waited");
  say(`guest waits: dock "${await dockOf(guestPage)}"`);
  await app.shot(guestPage, "03-remind-dock-guest-light");
  await guestPage.goto(new URL("/scenarios", app.base).toString());
  await guestPage.locator('[data-testid="pictures-ask-play"]').click({ timeout: 1500 }).catch(() => undefined);
  await guestPage.setViewportSize({ width: 390, height: 844 });
  // The Play online card's All tables opens the list (the card shows the button once a table exists).
  await guestPage.locator('[data-testid="online-tables"]').click({ timeout: 20000 }).catch(() => say("no All tables button on the card"));
  await guestPage.waitForSelector('[data-testid^="online-remind-online"], [data-testid^="online-remind-"]', WAIT).catch(() => say("no Remind button on the row"));
  await guestPage.waitForTimeout(800);
  await app.shot(guestPage, "04-remind-row-light-phone");
  say(`row: ${await textOf(guestPage, "online-list-rows")}`);
  await guestPage.locator('[data-testid^="online-remind-"]:not([data-testid^="online-remind-row-"])').first().click({ timeout: 4000 });
  await guestPage.waitForTimeout(1500);
  await app.shot(guestPage, "05-remind-row-sent-light-phone");
  say(`row after tap: ${await textOf(guestPage, "online-list-rows")}`);
  const held = (await kept()) as { discordId: string; scenarioId: string; senderName: string; link: string }[];
  say(`the guest's tap added ${held.length - before} reminder(s): ${JSON.stringify(held.at(-1))}`);

  // The table's dock after the tap, opened from the row (the state stays), then reloaded: the server refuses a second one with the time.
  await guestPage.locator('[data-testid^="online-table-"]').first().click({ timeout: 4000 });
  await guestPage.waitForSelector('[data-testid="online-remind"]', WAIT).catch(() => undefined);
  await guestPage.setViewportSize({ width: 844, height: 390 });
  await guestPage.waitForTimeout(1500);
  if (await has(guestPage, "quest-advance")) await passGate(guestPage);
  await guestPage.waitForTimeout(800);
  say(`guest dock after the row's tap: "${await dockOf(guestPage)}"`);
  await app.shot(guestPage, "06-remind-sent-dock-light");
  await reopen(guestPage, tableUrl, "online-remind");
  await guestPage.locator('[data-testid="online-remind"]').click({ timeout: 4000 }).catch(() => say("no button after the reload"));
  await guestPage.waitForTimeout(1500);
  say(`guest after a second tap: dock "${await dockOf(guestPage)}"; the bot got ${(await kept()).length - before} in all`);
  await app.shot(guestPage, "07-remind-limit-dock-light");

  // The take-seat panel: the host's seat shown as away for nine days; the button stands beside Take the seat.
  table.tamper.away = "Aragorn";
  await reopen(guestPage, tableUrl, "online-take-seat");
  say(`take-seat panel: dock "${await dockOf(guestPage)}"`);
  await app.shot(guestPage, "08-remind-take-seat-light");
  await guestPage.locator('[data-testid="online-remind"]').click({ timeout: 4000 }).catch(() => say("no button on the take-seat panel"));
  await guestPage.waitForTimeout(1500);
  say(`take-seat panel after a tap: dock "${await dockOf(guestPage)}"`);
  await app.shot(guestPage, "09-remind-take-seat-limit-light");
  table.tamper.away = null;

  // Settings: Gimli has no Discord sign-in (the switch says so); Aragorn turns reminders off, and the button then reads "cannot get reminders".
  await guestPage.setViewportSize({ width: 390, height: 844 });
  say(`guest settings: ${await settings(app, guestPage, "10-settings-no-discord-light-phone")}`);
  await hostPage.setViewportSize({ width: 390, height: 844 });
  say(`host settings: ${await settings(app, hostPage, "11-settings-switch-on-dark-phone")}`);
  await hostPage.locator('[data-testid="app-settings-online-remind"]').click({ timeout: 4000 });
  await hostPage.waitForTimeout(1500);
  await app.shot(hostPage, "12-settings-switch-off-dark-phone");
  await guestPage.setViewportSize({ width: 844, height: 390 });
  await reopen(guestPage, tableUrl, "online-remind");
  await guestPage.locator('[data-testid="online-remind"]').click({ timeout: 4000 }).catch(() => undefined);
  await guestPage.waitForTimeout(1500);
  say(`guest after the host turned reminders off: dock "${await dockOf(guestPage)}"; the bot got ${(await kept()).length - before} in all`);
  await app.shot(guestPage, "13-remind-cannot-light");
  await guestPage.setViewportSize({ width: 1280, height: 800 });
  await guestPage.waitForTimeout(1200);
  await app.shot(guestPage, "14-remind-cannot-desktop");
}
