// The pieces of the live online scripts (`online-table.ts`, `online-seats.ts`; docs/development.md, Playing a table live): two signed-in browsers, the way to a dealt table, and the steps a page takes in a game.
import { seedLocalPlayers } from "../rooms/local-players.ts";

import type { App, Scheme } from "./app.ts";
import type { BrowserContext, Page } from "playwright";

const ACCOUNT = /^http:\/\/localhost:8787\//;
export const SHORT = { timeout: 800 };

export type Player = { token: string; expiresAt: number; name: string };

// The account server answers CORS for an https web origin only: a page route sets the headers the local web origin needs, and drops the Origin header the server checks.
async function allowAccountCalls(context: BrowserContext, origin: string): Promise<void> {
  await context.route(ACCOUNT, async (route) => {
    const headers = { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS", "access-control-expose-headers": "x-revision, x-changed-at, x-client, x-app-version" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const { origin: _origin, ...sent } = route.request().headers();
    const response = await route.fetch({ headers: sent });
    return route.fulfill({ response, headers: { ...response.headers(), ...headers } });
  });
}

// The signed-in device's record, as the app keeps it (src/screens/account).
const recordOf = (p: Player) => ({ token: p.token, expiresAt: p.expiresAt, label: p.name, provider: "discord", providers: ["discord"], revision: null, marker: null, uploadedAt: null, featsAt: null, auto: false, postsConfirmed: false });

export async function signIn(context: BrowserContext, origin: string, player: Player): Promise<void> {
  await allowAccountCalls(context, origin);
  await context.addInitScript((record) => { if (!localStorage.getItem("middle-earth-player.account")) localStorage.setItem("middle-earth-player.account", JSON.stringify(record)); }, recordOf(player));
}

export const dockOf = async (page: Page): Promise<string> => (await page.locator('[data-testid="dock"]').innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();
export const barOf = async (page: Page): Promise<string> => (await page.locator('[data-testid="table-top-bar"]').innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();
export const has = async (page: Page, id: string): Promise<boolean> => (await page.locator(`[data-testid="${id}"]`).count()) > 0;

/** The quest stage's screen, shown when a table opens and when the quest advances: Space is its Continue. */
export async function passGate(page: Page): Promise<void> {
  await page.keyboard.press("Space");
  await page.waitForTimeout(600);
}

/** A window that asks for a pick: the first option that the sheet does not say would be destroyed, then the sheet's primary button (the first press asks, the second sends). */
async function choose(page: Page): Promise<boolean> {
  if (!(await has(page, "sheet-primary"))) return false;
  const options = page.locator('[data-testid^="sheet-option-"]');
  const option = (await options.filter({ hasNotText: /destroyed/i }).count()) ? options.filter({ hasNotText: /destroyed/i }).first() : options.last();
  if (await option.count()) {
    await option.click({ timeout: 2000 }).catch(() => undefined);
    await page.waitForTimeout(300);
  }
  const button = page.locator('[data-testid="sheet-primary"]');
  if ((await button.getAttribute("aria-disabled", SHORT).catch(() => null)) === "true") return false;
  await button.click({ timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(250);
  if (await button.count()) await button.click({ timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  return true;
}

/** One step for a page: the quest screen's Continue, the dock's primary action by its key (the dock shows Space on it), a sheet that asks for a pick, or the dock's answer that declines or opens the list of choices. Returns whether it did something. */
export async function step(page: Page, mine: boolean): Promise<boolean> {
  if (await has(page, "quest-advance")) {
    await passGate(page);
    return true;
  }
  if (await has(page, "key-hint-Space")) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(700);
    return true;
  }
  if (await choose(page)) return true;
  // The dock's first other answer by its key (1): it declines (Do not engage, Leave undefended); the first press arms it and the second sends it. A window whose first answer cannot go yet (Defend with no card chosen) takes the second.
  if (!mine) return false;
  // A pick among cards: the list shows the choices as rows, and the next step picks the first.
  const declines = /Leave undefended|Do not engage/.test(await dockOf(page));
  if (!declines && (await has(page, "sheet-list"))) {
    await page.locator('[data-testid="sheet-list"]').click({ timeout: 2000 }).catch(() => undefined);
    await page.waitForTimeout(700);
    return true;
  }
  for (const key of ["1", "1", "2", "2"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(500);
  return true;
}


/** Two players at a dealt table: the host's page (in `app.context`) and the guest's (in `second`), both at the table's size, and the invite link. */
export type Table = { hostPage: Page; guestPage: Page; second: BrowserContext; link: string; host: Player; guest: Player; tamper: { on: boolean; away: string | null } };

/** The options of a table: the app's theme for each player, `openHands` (the host turns the briefing's Open hands switch on), `spectators` (the Spectators switch), `public` (a public table, listed), `scale` (the text size both players use), `stage` (called with the page at the briefing's switch, the host's waiting room and the guest's), and whether the guest's digests can be spoiled on the wire (`tamper.on`), which makes the two devices differ as a build with other rules would. */
export type TableOptions = { shots?: boolean; scale?: "small" | "medium" | "large" | "xlarge"; discord?: readonly [boolean, boolean]; host?: Scheme; guest?: Scheme; openHands?: boolean; spectators?: boolean; public?: boolean; announce?: boolean; stage?: (stage: "briefing" | "host-lobby" | "guest-lobby", page: Page) => Promise<void> };

const flip = (hex: string): string => `${hex[0] === "0" ? "1" : "0"}${hex.slice(1)}`;

/** A message of the room with the seat of `name` shown as away for nine days: the offer to take a seat a week after its player left, which a live run cannot wait for. */
function awayShown(text: string, name: string): string {
  try {
    const message = JSON.parse(text) as unknown;
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (typeof value !== "object" || value === null) return;
      const record = value as Record<string, unknown>;
      if (record.displayName === name && "connected" in record) Object.assign(record, { connected: false, awaySince: Date.now() - 9 * 24 * 3600 * 1000 });
      Object.values(record).forEach(walk);
    };
    walk(message);
    return JSON.stringify(message);
  } catch {
    return text;
  }
}

/** A digest message with its first online digest changed: the room then sees two seats that disagree. */
function spoiled(text: string): string {
  try {
    const message = JSON.parse(text) as { type?: string; items?: { online?: string }[]; item?: { online?: string } };
    if (message.type === "digest" && message.items) {
      for (const item of message.items) if (item.online) item.online = flip(item.online);
    } else if (message.type === "repairDigest" && message.item?.online) message.item.online = flip(message.item.online);
    return JSON.stringify(message);
  } catch {
    return text;
  }
}

/** The host opens a table from the briefing, the guest joins by the link, both pick a deck and are ready, the room counts down and deals. `shots` names the pictures of the briefing and the waiting rooms. */
export async function startTable(app: App, say: (line: string) => void, names: readonly [string, string], options: TableOptions = {}): Promise<Table> {
  const shots = options.shots ?? true;
  const [host, guest] = seedLocalPlayers(names, Date.now(), options.discord ?? []) as [Player, Player];
  await signIn(app.context, app.base, host);
  if (options.host) await app.theme(options.host);
  if (options.scale) {
    const settings = await app.open("/settings", { wait: "app-settings-open-look", settle: 300 });
    await app.tap(settings, "app-settings-open-look", 300);
    await app.tap(settings, `app-settings-scale-${options.scale}`, 300);
    await settings.close();
  }
  const hostPage = await app.open("/standalone/briefing/a-shadow-of-the-past", { wait: "seats-online" });
  hostPage.on("dialog", (dialog) => void dialog.accept());
  await app.tap(hostPage, "seats-online");
  if (shots) await app.shot(hostPage, "00-briefing-online");
  if (options.openHands) await app.tap(hostPage, "online-open-hands");
  if (options.spectators) await app.tap(hostPage, "online-spectators");
  if (options.public) await app.tap(hostPage, "online-visibility-public");
  if (options.announce) await app.tap(hostPage, "online-announce");
  await options.stage?.("briefing", hostPage);
  await app.tap(hostPage, "deck-pick-0-stealth-and-steadfastness");
  await app.tap(hostPage, "ringbearer-141001");
  await app.tap(hostPage, "difficulty-easy");
  await app.tap(hostPage, "online-open");
  await hostPage.waitForSelector('[data-testid="online-invite-link"]', { timeout: 30000 }).catch(async (error: unknown) => {
    say(`the table did not open: ${(await hostPage.locator("body").innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").slice(0, 300)} ${JSON.stringify(app.problems(hostPage))}`);
    throw error;
  });
  const link = (await hostPage.locator('[data-testid="online-invite-link"]').innerText()).trim();
  say(`invite ${link}`);
  if (shots) await app.shot(hostPage, "01-host-lobby");
  await options.stage?.("host-lobby", hostPage);

  const second = await app.browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
  await signIn(second, app.base, guest);
  const tamper: Table["tamper"] = { on: false, away: null };
  await second.routeWebSocket(/localhost:8788/, (socket) => {
    const server = socket.connectToServer();
    socket.onMessage((message) => server.send(tamper.on && typeof message === "string" ? spoiled(message) : message));
    server.onMessage((message) => socket.send(tamper.away && typeof message === "string" ? awayShown(message, tamper.away) : message));
    socket.onClose(() => void server.close());
    server.onClose(() => void socket.close());
  });
  if (options.guest) {
    const settings = await second.newPage();
    await settings.goto(new URL("/settings", app.base).toString());
    await settings.locator('[data-testid="pictures-ask-play"]').click({ timeout: 2500 }).catch(() => undefined);
    await app.tap(settings, "app-settings-open-look", 300);
    await app.tap(settings, `app-settings-theme-${options.guest}`, 300);
    if (options.scale) await app.tap(settings, `app-settings-scale-${options.scale}`, 300);
    await settings.close();
  } else if (options.scale) {
    const settings = await second.newPage();
    await settings.goto(new URL("/settings", app.base).toString());
    await settings.locator('[data-testid="pictures-ask-play"]').click({ timeout: 2500 }).catch(() => undefined);
    await app.tap(settings, "app-settings-open-look", 300);
    await app.tap(settings, `app-settings-scale-${options.scale}`, 300);
    await settings.close();
  }
  const guestPage = await second.newPage();
  guestPage.on("dialog", (dialog) => void dialog.accept());
  await guestPage.goto(new URL(new URL(link).pathname, app.base).toString());
  await guestPage.locator('[data-testid="pictures-ask-play"]').click({ timeout: 2500 }).catch(() => undefined);
  await guestPage.waitForSelector('[data-testid="online-ready"]', { timeout: 30000 }).catch(async () => say(`guest lobby ids: ${(await app.testIds(guestPage)).join(" ")}`));
  await app.tap(guestPage, "deck-pick-0-wisdom-and-wizardry").catch(() => undefined);
  await app.tap(guestPage, "online-ready");
  await app.tap(hostPage, "online-ready");
  if (shots) await app.shot(guestPage, "02-guest-lobby");
  await options.stage?.("guest-lobby", guestPage);
  // Both players are ready: the room counts three seconds and deals (no Deal button). Both lobbies go when the table opens.
  await Promise.all([hostPage, guestPage].map((page) => page.waitForSelector('[data-testid="online-ready"], [data-testid="online-unready"]', { state: "detached", timeout: 20000 })));

  await hostPage.setViewportSize({ width: 844, height: 390 });
  await guestPage.setViewportSize({ width: 844, height: 390 });
  return { hostPage, guestPage, second, link, host, guest, tamper };
}
