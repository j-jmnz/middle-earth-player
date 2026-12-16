// `pnpm browser run scripts/browser/online-table.ts --base http://127.0.0.1:8099 --net --out <dir>`: plays an online table between two browsers against the local servers
// (docs/development.md, Playing a table live): a host opens a table from the briefing, a guest joins by the link, both pick decks and Ready, the room deals, both play rounds,
// one page reloads into the table, the Scenarios tab lists the table, one player goes away, the host asks to resign and the guest agrees, and both result screens open.
import type { App } from "./app.ts";
import { barOf, dockOf, has, passGate, SHORT, startTable, step } from "./online-live.ts";
import type { Page } from "playwright";

const ROUNDS = Number(process.env.ONLINE_TABLE_ROUNDS ?? 3);

/** Before the game is played: the host asks to resign (the app's own question, then the dock waits with Withdraw), the guest sees the request in the dock and keeps playing, and the guest's connection drops for the danger line. */
async function askAndKeepPlaying(hostPage: Page, guestPage: Page, app: App, say: (line: string) => void): Promise<void> {
  for (const page of [hostPage, guestPage]) {
    await page.waitForSelector('[data-testid="quest-advance"]', { timeout: 30000 }).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
  }
  await hostPage.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 }).catch(() => undefined);
  await app.tap(hostPage, "table-menu");
  await app.shot(hostPage, "10-host-menu-online");
  await app.tap(hostPage, "resign-open");
  await app.shot(hostPage, "10a-host-resign-question");
  await app.tap(hostPage, "online-resign-sheet-confirm");
  await hostPage.waitForTimeout(1500);
  await app.shot(hostPage, "10b-host-resign-waiting");
  await guestPage.waitForSelector('[data-testid="online-resign-keep"]', { timeout: 20000 });
  await app.shot(guestPage, "11-guest-resign-request");
  await app.tap(guestPage, "online-resign-keep");
  await hostPage.waitForTimeout(1000);
  say(`resign kept: host dock ${await dockOf(hostPage)}`);
  const context = guestPage.context();
  await context.setOffline(true);
  await guestPage.waitForTimeout(6000);
  // The banner above the top bar says the connection is lost (the status line stays empty for a dropped connection).
  say(`guest status offline: ${(await guestPage.locator('[data-testid="online-connection-line"]').innerText(SHORT).catch(() => "none")).trim()}`);
  await app.shot(guestPage, "16-guest-connection-dropped");
  // The host's table says the guest is away, and the peek banner shares the band: the small phone is the tight case.
  await hostPage.setViewportSize({ width: 667, height: 375 });
  await hostPage.locator('[data-testid="threat-1"]').click({ timeout: 3000 }).catch(() => undefined);
  await hostPage.waitForTimeout(1200);
  await app.shot(hostPage, "17-host-peek-and-status");
  await hostPage.keyboard.press("Escape");
  await hostPage.setViewportSize({ width: 844, height: 390 });
  await context.setOffline(false);
  await guestPage.waitForTimeout(8000);
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const { hostPage, guestPage, second, link } = await startTable(app, say, ["Aragorn", "Gimli"]);
  const pages = [["host", hostPage], ["guest", guestPage]] as const;
  await askAndKeepPlaying(hostPage, guestPage, app, say);
  const seen: Record<string, string> = {};
  let round = 0;
  let shotOwn = false;
  let shotOther = false;
  let idle = 0;
  let still = 0;
  for (let i = 0; i < 400 && round <= ROUNDS && idle < 8 && still < 25; i += 1) {
    let acted = false;
    let changed = false;
    for (const [who, page] of pages) {
      const dock = await dockOf(page);
      const bar = await barOf(page);
      if (who === "host" && /Refresh Resource Planning/.test(bar) && !/Refresh Resource Planning/.test(seen.hostBar ?? "")) round += 1;
      if (who === "host") seen.hostBar = bar;
      const key = `${bar} | ${dock}`;
      if (seen[who] !== key) { changed = true; seen[who] = key; say(`${i} ${who}: ${key.slice(0, 200)}`); }
      if ((await has(page, "key-hint-Space")) && !(await has(page, "quest-advance")) && !shotOwn) { shotOwn = true; await app.shot(page, "03-table-my-turn"); }
      if (!(await has(page, "key-hint-Space")) && !(await has(page, "quest-advance")) && /Waiting for/i.test(dock) && !shotOther) { shotOther = true; await app.shot(page, "04-table-other-decides"); }
      if (await step(page, /^(Player \d|You) ·/.test(dock))) acted = true;
    }
    if (!acted && i % 10 === 0) say(`idle ids host: ${(await app.testIds(hostPage)).join(" ")}`);
    if (i % 10 === 0) say(`iteration ${i}: round ${round}, acted ${acted}, notice host "${await hostPage.locator('[data-testid="online-notice"]').innerText(SHORT).catch(() => "")}"`);
    idle = acted ? 0 : idle + 1;
    still = changed ? 0 : still + 1;
    if (!acted) await hostPage.waitForTimeout(700);
  }
  if (idle >= 8 || still >= 25) {
    say(`idle: host ${await app.shot(hostPage, "idle-host")}, guest ${await app.shot(guestPage, "idle-guest")}`);
    say(`idle ids guest: ${(await app.testIds(guestPage)).join(" ")}`);
  }
  say(`reached round ${round}`);
  const tableUrl = (page: Page): string => page.url();
  // The game can end before the rounds are played (the players here pick without care): its outcome sheet then leads both pages to the result.
  const resultAt = /\/online\/result\//;
  const over = resultAt.test(hostPage.url()) || (await has(hostPage, "sheet-outcome"));
  await app.shot(hostPage, "05-host-table");
  say(`the game is ${over ? "over" : "on"}: host ${tableUrl(hostPage)}, guest ${tableUrl(guestPage)}`);

  // The other player's play area opens from their dial, and never their hand.
  if (!over) {
    await hostPage.locator('[data-testid="threat-1"]').click({ timeout: 3000 }).catch(() => undefined);
    await hostPage.waitForTimeout(800);
    await app.shot(hostPage, "06-host-other-play-area");
    await hostPage.keyboard.press("Escape");
  }

  // A reload of the guest's page returns into the table (or the outcome).
  await guestPage.reload();
  await guestPage.waitForSelector(over ? '[data-testid="online-result"]' : '[data-testid="dock"]', { timeout: 40000 });
  await guestPage.waitForTimeout(1500);
  say(`guest after reload: ${await barOf(guestPage)} | ${await dockOf(guestPage)} | ${guestPage.url()}`);
  await app.shot(guestPage, "07-guest-after-reload");

  // The status line: the guest goes away and the host's table says so.
  const guestUrl = guestPage.url();
  await guestPage.close();
  await hostPage.waitForTimeout(4000);
  say(`host status: ${(await hostPage.locator('[data-testid="online-status"]').innerText(SHORT).catch(() => "none")).trim()}`);
  await app.shot(hostPage, "08-host-status-away");
  const back = await second.newPage();
  back.on("dialog", (dialog) => void dialog.accept());
  await back.setViewportSize({ width: 844, height: 390 });
  await back.goto(guestUrl);
  await back.waitForSelector(over ? '[data-testid="online-result"]' : '[data-testid="dock"]', { timeout: 40000 }).catch(async (error: unknown) => {
    say(`the guest did not return: ${(await back.locator("body").innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").slice(0, 300)} ${JSON.stringify(app.problems(back))}`);
    await app.shot(back, "debug-guest-return");
    throw error;
  });

  // The Scenarios tab's Play online card names the table that waits and counts the tables; All tables lists them with whose turn it is.
  await hostPage.goto(new URL("/scenarios", app.base).toString());
  await hostPage.waitForSelector('[data-testid="online-tables"]', { timeout: 40000 });
  await hostPage.waitForTimeout(2500);
  say(`play online card: ${(await hostPage.locator('[data-testid="play-online"]').innerText(SHORT).catch(() => "")).replace(/\s+/g, " ")}`);
  await hostPage.setViewportSize({ width: 390, height: 844 });
  await app.shot(hostPage, "09-host-scenarios-card");
  await hostPage.locator('[data-testid="online-tables"]').click({ timeout: 4000 });
  await hostPage.waitForSelector('[data-testid="online-list-rows"]', { timeout: 10000 });
  say(`online tables: ${(await hostPage.locator('[data-testid="online-list-rows"]').innerText(SHORT).catch(() => "")).replace(/\s+/g, " ")}`);
  await app.shot(hostPage, "09-host-scenarios-list");
  await hostPage.setViewportSize({ width: 844, height: 390 });
  await hostPage.goto(new URL(new URL(link).pathname.replace("/online/", over ? "/online/result/" : "/online/table/"), app.base).toString());
  await hostPage.waitForSelector(over ? '[data-testid="online-result"]' : '[data-testid="dock"]', { timeout: 40000 });
  await hostPage.waitForTimeout(1500);

  // Resign needs the other player's OK: the host asks, the guest sees the proposal and agrees.
  if (!over) {
    // A table that opens shows the quest stage's screen first; Space passes it.
    for (const [who, page] of [["host", hostPage], ["guest", back]] as const) say(`${who} at the table: gate ${await has(page, "quest-advance")}; ${await barOf(page)} | ${await dockOf(page)}`);
    for (const page of [hostPage, back]) if (await has(page, "quest-advance")) await passGate(page);
    await hostPage.waitForTimeout(800);
    // The reopened table catches up with the room before a move can go.
    await hostPage.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 });
    await app.tap(hostPage, "table-menu");
    await app.tap(hostPage, "resign-open");
    await app.shot(hostPage, "10a-host-resign-question");
    await app.tap(hostPage, "online-resign-sheet-confirm");
    await hostPage.waitForTimeout(1500);
    await app.shot(hostPage, "10-host-resign-asked");
    await back.waitForSelector('[data-testid="online-resign-agree"]', { timeout: 20000 });
    await app.shot(back, "11-guest-resign-proposal");
    // Agree is a second tap, as every dock answer that ends something is.
    await app.tap(back, "online-resign-agree");
    await app.tap(back, "online-resign-agree");
    await back.waitForTimeout(1500);
  }

  // The outcome sheet of each table leads to the result.
  for (const [who, page] of [["host", hostPage], ["guest", back]] as const) {
    if (!over) {
      await page.waitForSelector('[data-testid="sheet-outcome"]', { timeout: 30000 }).catch(async (error: unknown) => {
        say(`${who} has no outcome: ${await barOf(page)} | ${await dockOf(page)} | ${(await app.testIds(page)).join(" ")}`);
        await app.shot(page, `debug-${who}-no-outcome`);
        throw error;
      });
      await app.shot(page, `12-${who}-outcome`);
      await page.keyboard.press("Space");
    }
    await page.waitForSelector('[data-testid="online-result"]', { timeout: 30000 });
    await page.waitForTimeout(1500);
    say(`${who} result: ${(await page.locator('[data-testid="online-result"]').innerText(SHORT).catch(() => "")).replace(/\s+/g, " ")}`);
    await app.shot(page, `13-${who}-result`);
  }

  // Play again opens a new waiting room for the host and offers the guest a Join.
  // Both results hold the Thank row; the host thanks the guest, and Play again opens its sheet of choices before the table opens.
  await app.tap(hostPage, "online-thanks-goodPartner");
  await app.tap(hostPage, "online-result-again");
  await hostPage.waitForSelector('[data-testid="online-again-sheet"]', { timeout: 10000 });
  await app.shot(hostPage, "13a-host-again-sheet");
  await app.tap(hostPage, "online-again-play");
  await hostPage.waitForSelector('[data-testid="online-invite-link"]', { timeout: 30000 });
  await back.waitForSelector('[data-testid="online-again-join"]', { timeout: 30000 });
  await app.shot(back, "14-guest-again-offered");
  await app.tap(back, "online-again-join");
  await back.waitForSelector('[data-testid="online-ready"]', { timeout: 30000 });
  await app.shot(back, "15-guest-new-room");
  say("play again: the new waiting room holds both players");
  await second.close();
}
