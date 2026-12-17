// `pnpm browser run scripts/browser/online-chat.ts --base http://127.0.0.1:8099 --net --out <dir>`: table chat against the local servers (docs/development.md, Playing a table live). The account server needs MODERATION_KEY
// and BAN_KEY in its `.dev.vars` (`MODERATION_KEY=chat-key`, or the key in CHAT_MODERATION_KEY) and the local bot double bound as BOT (scripts/rooms/local-bot), which keeps each report. Two players sit at a table; both read the
// waiting room's Chat button. The host writes: the rules sheet comes first and is accepted; the guest sees the preview and the dot on the closed table, opens the panel and answers. The guest reports the host's line from a long
// press; the report reaches the bot double with the picked line. The run then places a chat ban the way the bot's Ban button does (`POST /bot/moderate`), and the room enforces it within a minute: the host's next line is refused
// and the panel reads the ban's sentence. The ban is lifted at the end. The run writes PNGs (phone landscape light and dark, a desktop window) and reports what each page shows.
import { createHash } from "node:crypto";

import type { Page } from "playwright";

import type { App } from "./app.ts";
import { dockOf, has, passGate, startTable, SHORT } from "./online-live.ts";

const WAIT = { timeout: 30000 };
const BOT = "http://localhost:8789/?reports";
const ACCOUNTS = "http://localhost:8787";
const KEY = process.env["CHAT_MODERATION_KEY"] ?? "chat-key";

const publicIdOf = (name: string): string => createHash("sha256").update(`public:${name}`).digest("base64url").slice(0, 22);
const textOf = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).first().innerText(SHORT).catch(() => "")).replace(/\s+/g, " ").trim();
const count = (page: Page, id: string): Promise<number> => page.locator(`[data-testid="${id}"]`).count();

async function moderate(body: Record<string, unknown>): Promise<unknown> {
  const response = await fetch(`${ACCOUNTS}/bot/moderate`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  return response.json().catch(() => ({ status: response.status }));
}

async function settle(pages: Page[]): Promise<void> {
  for (const page of pages) {
    await page.waitForSelector('[data-testid="quest-advance"]', WAIT).catch(() => undefined);
    if (await has(page, "quest-advance")) await passGate(page);
    await page.waitForFunction(() => !/Catching up/.test(document.querySelector('[data-testid="dock"]')?.textContent ?? ""), undefined, { timeout: 30000 }).catch(() => undefined);
  }
}

async function write(page: Page, text: string): Promise<void> {
  await page.locator('[data-testid="chat-input"]').fill(text);
  await page.locator('[data-testid="chat-send"]').click();
  await page.waitForTimeout(500);
}

export default async function (app: App, log?: { notice: (line: string) => void }): Promise<void> {
  const say = (line: string): void => (log ? log.notice(line) : console.log(line));
  const aragorn = publicIdOf("Aragorn");
  say(`lifted before: ${JSON.stringify(await moderate({ action: "lift", publicId: aragorn }))}`);
  const table = await startTable(app, say, ["Aragorn", "Gimli"], {
    shots: false,
    discord: [true, true],
    host: "light",
    guest: "dark",
    stage: async (stage, page) => {
      if (stage !== "guest-lobby") return;
      say(`lobby: chat row ${await has(page, "online-chat-row")}`);
      await app.shot(page, "00-lobby-chat-button");
      await app.tap(page, "online-chat-open");
      await app.shot(page, "01-lobby-chat-panel");
      await app.tap(page, "chat-close");
    },
  });
  const { hostPage, guestPage } = table;
  await settle([hostPage, guestPage]);
  say(`host dock "${await dockOf(hostPage)}" | guest dock "${await dockOf(guestPage)}"`);
  say(`chat pill: host ${await has(hostPage, "chat-pill")} guest ${await has(guestPage, "chat-pill")}`);
  await app.shot(hostPage, "02-table-closed-light");

  // 1. The host writes: the rules sheet first.
  await app.tap(hostPage, "chat-pill");
  await app.shot(hostPage, "03-panel-empty-light");
  await hostPage.locator('[data-testid="chat-input"]').fill("I can take the Hill Troll.");
  await hostPage.locator('[data-testid="chat-send"]').click();
  await hostPage.waitForSelector('[data-testid="chat-rules"]', { timeout: 5000 }).catch(() => say("no rules sheet"));
  say(`rules sheet shown: ${await has(hostPage, "chat-rules")}`);
  await hostPage.waitForTimeout(700);
  await app.shot(hostPage, "04-rules-sheet-light");
  await app.tap(hostPage, "chat-rules-accept");
  await hostPage.waitForSelector('[data-testid^="chat-line-"]', { timeout: 6000 }).catch(() => say("the host's line did not show"));
  say(`host lines: ${await count(hostPage, "chat-line-1")} (id 1)`);

  // 2. The guest sees the preview and the dot on the closed table.
  await guestPage.waitForSelector('[data-testid="chat-preview"]', { timeout: 6000 }).catch(() => say("no preview on the guest's table"));
  say(`guest preview "${await textOf(guestPage, "chat-preview")}" | dot ${await has(guestPage, "chat-pill-dot")}`);
  await app.shot(guestPage, "05-preview-dark");
  await app.tap(guestPage, "chat-pill");
  say(`guest panel line: "${await textOf(guestPage, "chat-line-1")}" | dot after open ${await has(guestPage, "chat-pill-dot")}`);
  await write(guestPage, "Good. I quest with all three.");
  await guestPage.waitForTimeout(500);
  await app.shot(guestPage, "06-panel-dark");
  say(`the guest was asked for the rules: ${await has(guestPage, "chat-rules")}`);
  if (await has(guestPage, "chat-rules")) {
    await app.tap(guestPage, "chat-rules-accept");
    await guestPage.waitForTimeout(600);
    await app.shot(guestPage, "06b-panel-dark-sent");
  }
  await hostPage.waitForTimeout(800);
  say(`host sees ${await count(hostPage, "chat-line-2")} reply (id 2): "${await textOf(hostPage, "chat-line-2")}"`);
  await app.shot(hostPage, "07-panel-both-light");
  // Mute: the pill says so while the table's chat is muted; the panel then opens again and unmutes.
  await app.tap(hostPage, "chat-mute");
  await app.tap(hostPage, "chat-close");
  await hostPage.waitForTimeout(500);
  say(`the pill while muted: "${await textOf(hostPage, "chat-pill")}"`);
  await app.shot(hostPage, "07b-pill-muted-light");
  await app.tap(hostPage, "chat-pill");
  await hostPage.waitForTimeout(400);
  await app.tap(hostPage, "chat-mute");
  await guestPage.setViewportSize({ width: 1280, height: 800 });
  await guestPage.waitForTimeout(1200);
  await app.shot(guestPage, "08-panel-desktop");
  await guestPage.setViewportSize({ width: 844, height: 390 });
  await guestPage.waitForTimeout(600);

  // 3. The guest reports the host's line from a long press.
  const line = guestPage.locator('[data-testid="chat-line-1"]').first();
  const box = await line.boundingBox();
  if (box) {
    await guestPage.mouse.move(box.x + box.width / 2, box.y + box.height - 8);
    await guestPage.mouse.down();
    await guestPage.waitForTimeout(900);
    await guestPage.mouse.up();
  }
  await guestPage.waitForSelector('[data-testid="chat-report"]', { timeout: 5000 }).catch(() => say("no Report sheet from a long press"));
  say(`report sheet: ${await has(guestPage, "chat-report")} | line 1 picked ${await guestPage.locator('[data-testid="chat-report-line-1"]').getAttribute("aria-checked")}`);
  await guestPage.waitForTimeout(500);
  await app.shot(guestPage, "09-report-sheet-dark");
  await app.tap(guestPage, "chat-report-send");
  await guestPage.waitForSelector('[data-testid="chat-report-done"]', { timeout: 10000 }).catch(() => say("no report confirmation"));
  say(`report confirmation: "${await textOf(guestPage, "chat-report-done")}"`);
  await app.shot(guestPage, "10-report-sent-dark");
  const reports = (await (await fetch(BOT)).json()) as { id: number; reported: { name: string }; reporter: { name: string }; reason: string; lines: { text: string; picked: boolean }[] }[];
  const last = reports.at(-1);
  say(`the bot double kept ${reports.length} report(s); last: ${JSON.stringify(last)}`);
  await app.tap(guestPage, "chat-report-close");

  // 4. A ban placed as the bot's Ban button places it: the room enforces it within a minute.
  say(`ban: ${JSON.stringify(await moderate({ action: "ban", publicId: aragorn, scope: "chat", reason: "abuse", days: 7, text: "Insults at a table.", reportId: last?.id }))}`);
  say("waiting 65 s for the room to ask the account server");
  await hostPage.waitForTimeout(65000);
  say(`before the host writes: panel ${await has(hostPage, "chat-panel")} input ${await has(hostPage, "chat-input")} ban sentence ${await has(hostPage, "chat-banned")}`);
  if (!(await has(hostPage, "chat-banned"))) {
    await write(hostPage, "One more line, before the room knows.");
    await hostPage.waitForTimeout(3000);
    say(`the room's check came back: ban sentence ${await has(hostPage, "chat-banned")}, input ${await has(hostPage, "chat-input")}`);
    if (await has(hostPage, "chat-input")) await write(hostPage, "This line must be refused.");
    await hostPage.waitForSelector('[data-testid="chat-banned"]', { timeout: 8000 }).catch(() => say("no ban sentence on the host's panel"));
  }
  say(`host panel: "${await textOf(hostPage, "chat-banned")}"`);
  await app.shot(hostPage, "11-banned-light");
  say(`guest got the refused line: ${await guestPage.getByText("This line must be refused.").count()}, the line sent before the check: ${await guestPage.getByText("One more line, before the room knows.").count()}`);

  // 5. The ban is lifted again, so a second run starts clean.
  say(`lifted: ${JSON.stringify(await moderate({ action: "lift", publicId: aragorn }))}`);
}
