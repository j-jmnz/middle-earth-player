// `pnpm browser run scripts/browser/online-hands.ts --base http://127.0.0.1:8099 --net --out <dir>`: the table's Open hands option against the local servers (docs/development.md, Playing a table live). `ONLINE_HANDS` picks a run:
// "switch": the briefing's Open hands switch in the light and the dark theme. "on": the host opens the table with Open hands on, the guest reads the host's deck in the waiting room, and at the table each player peeks at the other's area and
// sees the hand face up, on a phone in landscape and on a desktop window. "off": the table opens with hands closed, the peek shows no hand, then the host asks to turn Open hands on from the table menu, the guest agrees and the hand shows;
// the host turns it off again at once. Each run signs in its own two players, so a run is one value (the local players' tokens are new at each start).
import type { Page } from "playwright";

import type { App } from "./app.ts";
import { dockOf, has, passGate, startTable, step, SHORT, type Table } from "./online-live.ts";

const WAIT = { timeout: 30000 };

async function settle(table: Table): Promise<void> {
  for (const page of [table.hostPage, table.guestPage]) {
    await page.waitForSelector('[data-testid="quest-advance"]', WAIT).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
    await page.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 }).catch(() => undefined);
  }
}

const textOf = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();

/** The page peeks at the other player's area through their dial and waits for the banner. */
async function peek(page: Page, seat: 0 | 1): Promise<string> {
  await page.locator(`[data-testid="threat-${seat === 0 ? 1 : 0}"]`).click({ timeout: 4000 }).catch(() => undefined);
  await page.waitForSelector('[data-testid="peek-text"]', WAIT).catch(() => undefined);
  await page.waitForTimeout(1200);
  return textOf(page, "peek-text");
}

async function back(page: Page): Promise<void> {
  await page.locator('[data-testid="peek-back"]').click({ timeout: 3000 }).catch(() => undefined);
  await page.waitForTimeout(600);
}

async function switches(app: App, say: (line: string) => void): Promise<void> {
  for (const scheme of ["light", "dark"] as const) {
    await app.theme(scheme);
    const page = await app.open("/standalone/briefing/a-shadow-of-the-past", { wait: "seats-online" });
    await app.tap(page, "seats-online");
    await page.locator('[data-testid="online-open-hands"]').scrollIntoViewIfNeeded();
    await app.tap(page, "online-open-hands");
    await page.waitForTimeout(500);
    say(`switch ${scheme}: ${await textOf(page, "online-table-options")}`);
    await app.shot(page, `switch-${scheme}`);
  }
}

async function on(app: App, say: (line: string) => void): Promise<void> {
  const table = await startTable(app, say, ["Aragorn", "Gimli"], {
    shots: false,
    host: "dark",
    guest: "light",
    openHands: true,
    stage: async (stage, page) => {
      if (stage !== "guest-lobby") return;
      await page.waitForSelector('[data-testid="online-seat-0-show-deck"]', WAIT).catch(() => say("no Show deck button"));
      say(`guest waiting room: ${await textOf(page, "online-open-hands-line")}`);
      await app.shot(page, "waiting-room-guest");
      await app.tap(page, "online-seat-0-show-deck");
      await page.waitForSelector('[data-testid="online-deck-sheet"]', WAIT);
      await page.waitForTimeout(500);
      await app.shot(page, "waiting-room-guest-deck");
      await app.tap(page, "online-deck-sheet-close");
    },
  });
  const { hostPage, guestPage } = table;
  await settle(table);
  for (let i = 0; i < 4; i += 1) for (const page of [hostPage, guestPage]) await step(page, /^(Player \d|You) ·/.test(await dockOf(page)));
  say(`on: mark "${await textOf(hostPage, "online-hands-mark")}"`);
  await app.shot(hostPage, "table-open-mark-host");
  say(`on: host peek "${await peek(hostPage, 0)}"`);
  await app.shot(hostPage, "table-open-phone-landscape-host");
  // A tap on a card of their open hand reads it large, as any card: no play control comes with it.
  await app.tap(hostPage, "100,368");
  await hostPage.waitForSelector('[data-testid="card-preview-name"]', WAIT).catch(() => say("on: no card preview"));
  say(`on: card read "${await textOf(hostPage, "card-preview-name")}" | dock "${await dockOf(hostPage)}"`);
  await app.shot(hostPage, "table-open-card-read-host");
  await hostPage.keyboard.press("Escape");
  await hostPage.waitForTimeout(600);
  await hostPage.setViewportSize({ width: 1280, height: 800 });
  await hostPage.waitForTimeout(1200);
  await app.shot(hostPage, "table-open-desktop-host");
  await hostPage.setViewportSize({ width: 844, height: 390 });
  await back(hostPage);
  say(`on: guest peek "${await peek(guestPage, 1)}"`);
  await app.shot(guestPage, "table-open-phone-landscape-guest");
  say(`on: problems host ${JSON.stringify(app.problems(hostPage))} guest ${JSON.stringify(app.problems(guestPage))}`);
  await table.second.close();
}

async function off(app: App, say: (line: string) => void): Promise<void> {
  const table = await startTable(app, say, ["Aragorn", "Gimli"], { shots: false, host: "dark", guest: "dark" });
  const { hostPage, guestPage } = table;
  await settle(table);
  for (let i = 0; i < 4; i += 1) for (const page of [hostPage, guestPage]) await step(page, /^(Player \d|You) ·/.test(await dockOf(page)));
  say(`off: host peek "${await peek(hostPage, 0)}"`);
  await app.shot(hostPage, "table-closed-peek-host");
  await back(hostPage);
  await app.tap(hostPage, "table-menu");
  say(`off: menu row "${await textOf(hostPage, "hands-open")}"`);
  await app.shot(hostPage, "menu-hands-off-host");
  await app.tap(hostPage, "hands-open");
  await guestPage.waitForSelector('[data-testid="online-hands-agree"]', WAIT);
  say(`off: host dock "${await dockOf(hostPage)}" | guest dock "${await dockOf(guestPage)}"`);
  await app.shot(hostPage, "hands-asked-host");
  await app.shot(guestPage, "hands-asked-guest");
  // Keep hands closed: nothing changes and the host can ask again.
  await app.tap(guestPage, "online-hands-keep");
  await hostPage.waitForTimeout(1200);
  say(`off: after keep, host peek "${await peek(hostPage, 0)}"`);
  await back(hostPage);
  await app.tap(hostPage, "table-menu");
  await app.tap(hostPage, "hands-open");
  await guestPage.waitForSelector('[data-testid="online-hands-agree"]', WAIT);
  await app.tap(guestPage, "online-hands-agree");
  await hostPage.waitForTimeout(1500);
  say(`off: after agree, host peek "${await peek(hostPage, 0)}" | guest peek "${await peek(guestPage, 1)}"`);
  await app.shot(hostPage, "table-open-after-agree-host");
  await back(hostPage);
  // Off applies at once.
  await app.tap(hostPage, "table-menu");
  say(`off: menu row "${await textOf(hostPage, "hands-open")}"`);
  await app.tap(hostPage, "hands-open");
  await hostPage.waitForTimeout(1500);
  say(`off: after turning off, host peek "${await peek(hostPage, 0)}" | guest peek "${await peek(guestPage, 1)}"`);
  await app.shot(hostPage, "table-closed-again-host");
  say(`off: problems host ${JSON.stringify(app.problems(hostPage))} guest ${JSON.stringify(app.problems(guestPage))}`);
  await table.second.close();
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const which = process.env.ONLINE_HANDS ?? "on";
  if (which === "switch") await switches(app, say);
  else if (which === "off") await off(app, say);
  else await on(app, say);
}
