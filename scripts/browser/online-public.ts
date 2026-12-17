// `pnpm browser run scripts/browser/online-public.ts --base http://127.0.0.1:8099 --net --out <dir>`: public tables against the local servers (docs/development.md, Playing a table live). The host opens a public table from the
// briefing; a second player lists it, filters it (a filter sheet, a filter that matches nothing, a desktop window) and joins from the list; a third player who blocked the host does not see the table until Unblock in Settings;
// a browser with no sign-in reads the invite page's preview. The run reports what each page shows and writes PNGs of each screen.
import type { Page } from "playwright";

import type { App } from "./app.ts";
import { has, signIn, SHORT, type Player } from "./online-live.ts";
import { seedLocalPlayers } from "../rooms/local-players.ts";

const WAIT = { timeout: 30000 };

const textOf = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();

async function settled(page: Page, ids: readonly string[]): Promise<string> {
  await page.waitForSelector(ids.map((id) => `[data-testid="${id}"]`).join(", "), WAIT).catch(() => undefined);
  await page.waitForTimeout(500);
  for (const id of ids) if (await has(page, id)) return id;
  return "none";
}

/** The web app's build asks how to download pictures on its first page of a browser: the answer that plays at once. */
async function dismiss(page: Page): Promise<void> {
  await page.locator('[data-testid="pictures-ask-play"]').click({ timeout: 1500 }).catch(() => undefined);
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const [host, gimli, grima] = seedLocalPlayers(["Aragorn", "Gimli", "Grima"]) as [Player, Player, Player];

  // Before any table is open the list is empty: its state, with the player's own tables below it.
  const early = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  await signIn(early, app.base, gimli);
  const emptyPage = await early.newPage();
  await emptyPage.goto(new URL("/online/public", app.base).toString());
  await dismiss(emptyPage);
  say(`before any table: ${await settled(emptyPage, ["public-list", "public-empty", "public-no-match", "public-sign-in"])}`);
  await app.shot(emptyPage, "00-list-empty");
  await early.close();

  // The host opens a public table with Announce on.
  await signIn(app.context, app.base, host);
  const hostPage = await app.open("/standalone/briefing/a-shadow-of-the-past?table=public", { wait: "seats-online" });
  await dismiss(hostPage);
  hostPage.on("dialog", (dialog) => void dialog.accept());
  await hostPage.locator('[data-testid="online-announce"]').scrollIntoViewIfNeeded();
  await app.shot(hostPage, "01-briefing-public");
  say(`briefing: ${await textOf(hostPage, "online-public-line")} | ${await textOf(hostPage, "online-public-seen")}`);
  await app.tap(hostPage, "online-announce");
  await app.tap(hostPage, "deck-pick-0-stealth-and-steadfastness");
  await app.tap(hostPage, "ringbearer-141001");
  await app.tap(hostPage, "difficulty-easy");
  await app.tap(hostPage, "online-open");
  await hostPage.waitForSelector('[data-testid="online-invite-link"]', WAIT);
  const link = (await hostPage.locator('[data-testid="online-invite-link"]').innerText()).trim();
  say(`opened ${link}`);

  // A second player lists, filters and joins.
  const second = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  await signIn(second, app.base, gimli);
  const page = await second.newPage();
  await page.goto(new URL("/online/public", app.base).toString());
  await dismiss(page);
  say(`list: ${await settled(page, ["public-list", "public-empty", "public-no-match", "public-sign-in"])}`);
  await app.shot(page, "02-list-light");
  const joinId = await page.locator('[data-testid^="public-row-join-"]').first().getAttribute("data-testid", SHORT).catch(() => null);
  say(`join button: ${joinId}`);
  await app.tap(page, "public-filters-open");
  await app.shot(page, "03-filters");
  await app.tap(page, "public-filter-difficulty-Nightmare");
  await page.waitForTimeout(400);
  await app.shot(page, "04-filters-nightmare");
  await app.tap(page, "public-filter-show");
  say(`after a Nightmare filter: ${await settled(page, ["public-list", "public-no-match"])}`);
  await app.shot(page, "05-no-match");
  await app.tap(page, "public-clear");
  say(`after Clear all: ${await settled(page, ["public-list", "public-no-match"])}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(800);
  await app.shot(page, "06-list-desktop");
  await app.tap(page, "public-filters-open");
  await app.shot(page, "07-filters-desktop");
  await app.tap(page, "public-filter-show");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(500);
  await app.shot(page, "08-list-dark");

  // The invite page's preview, with no sign-in, in a phone's browser.
  const anon = await app.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: "light" });
  // Only the CORS route of a signed-in context is used here: the preview call itself carries no token (`signedIn: false`).
  await signIn(anon, process.env.INVITE_BASE ?? app.base, gimli);
  const anonPage = await anon.newPage();
  // The invite page is the web app build's (EXPO_PUBLIC_WEBAPP=1): INVITE_BASE names a server of that build.
  await anonPage.goto(new URL(new URL(link).pathname, process.env.INVITE_BASE ?? app.base).toString());
  await dismiss(anonPage);
  await settled(anonPage, ["online-invite-page-row", "online-invite-page"]);
  say(`invite page: ${(await anonPage.locator("body").innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").slice(0, 240)}`);
  await app.shot(anonPage, "09-invite-preview");
  await anon.close();

  // A third player who blocked the host does not see the table.
  const third = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  await signIn(third, app.base, grima);
  const blocker = await third.newPage();
  await blocker.goto(new URL("/online/public", app.base).toString());
  await dismiss(blocker);
  await settled(blocker, ["public-list", "public-empty"]);
  say(`before the block, third player sees the table: ${(await blocker.locator('[data-testid^="public-row-join-"]').count()) > 0}`);
  await blocker.locator('[data-testid^="public-row-host-"]').first().click({ timeout: 4000 }).catch(() => say("no host name to tap"));
  await blocker.waitForTimeout(500);
  await app.shot(blocker, "10-name-sheet");
  await blocker.locator('[data-testid$="-sheet-block"]').first().click({ timeout: 4000 }).catch(() => undefined);
  await blocker.locator('[data-testid$="-sheet-block"]').first().click({ timeout: 4000 }).catch(() => undefined);
  await blocker.waitForTimeout(800);
  await app.shot(blocker, "11-blocked");
  await blocker.goto(new URL("/online/public", app.base).toString());
  await dismiss(blocker);
  say(`after the block: ${await settled(blocker, ["public-list", "public-empty"])}, sees the table: ${(await blocker.locator('[data-testid^="public-row-join-"]').count()) > 0}`);
  await app.shot(blocker, "12-list-after-block");
  const blockedPage = blocker;
  await blockedPage.goto(new URL("/settings", app.base).toString());
  await dismiss(blockedPage);
  await app.tap(blockedPage, "app-settings-open-online", 500).catch(() => say("no Online play category"));
  await settled(blockedPage, ["app-settings-page-online"]);
  await blockedPage.waitForTimeout(800);
  await app.shot(blockedPage, "13-settings-online");
  say(`settings: ${await textOf(blockedPage, "app-settings-page-online")}`);
  await blockedPage.locator('[data-testid^="app-settings-online-unblock-"]').first().click({ timeout: 4000 }).catch(() => say("no Unblock"));
  await blockedPage.waitForTimeout(800);
  await blocker.goto(new URL("/online/public", app.base).toString());
  await dismiss(blocker);
  await settled(blocker, ["public-list", "public-empty"]);
  say(`after Unblock, sees the table: ${(await blocker.locator('[data-testid^="public-row-join-"]').count()) > 0}`);

  // The second player joins from the list.
  if (joinId) {
    await page.locator(`[data-testid="${joinId}"]`).click({ timeout: 4000 });
    await page.waitForSelector('[data-testid="online-ready"]', WAIT).catch(() => say("no waiting room after Join"));
    say(`joined: ${page.url()}`);
    await app.shot(page, "14-joined");
    // The third player's list keeps the filled table for a moment, marked Just filled, and then shows the empty state.
    await blocker.waitForSelector('[data-testid^="public-row-mark-"]', { timeout: 20000 }).catch(() => say("no mark on the filled table"));
    say(`mark: ${await blocker.locator('[data-testid^="public-row-mark-"]').first().innerText(SHORT).catch(() => "none")}`);
    await app.shot(blocker, "15-just-filled");
  }
  // The bot double kept the table's post: edited to Full when the second player sat, never deleted (user instruction, 2026-12-16).
  const kept = (await (await fetch("http://localhost:8789/?tables")).json().catch(() => [])) as { post: { hostName: string }; states: string[]; removed: boolean }[];
  say(`table post: ${JSON.stringify(kept.at(-1) ?? null)}`);
  await third.close();
  await second.close();
  say(`problems ${JSON.stringify(app.problems(hostPage))}`);
}
