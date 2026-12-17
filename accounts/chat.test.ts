// Chat on the account server (docs/architecture.md, Accounts, Chat reports and bans; docs/online-chat-duties.md): the rules a player accepted, the report the room hands on (stored, posted, limited), the moderator's
// ban by the bot's route (a keyed hash that outlasts the account), the sentence a banned player gets at the ticket, what the daily run deletes and what deleting an account removes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatReportOut } from "./chat-types.ts";
import { BAN_KEEP_MS, CHAT_REPORT_KEEP_MS, RATES } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { purgeChat } from "./store-chat.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

const KEY = "a-long-moderation-key-for-the-tests-only";
let kit: Kit;
let desk: RoomDesk;
let pending: Promise<unknown>[];

beforeEach(() => {
  kit = makeKit({ MODERATION_KEY: KEY, BAN_KEY: "a long key for the keyed hash of a ban" });
  pending = [];
  desk = new RoomDesk({ waitUntil: (work: Promise<unknown>) => void pending.push(work) } as never, kit.env);
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
  });
});
afterEach(() => vi.unstubAllGlobals());

interface Player {
  token: string;
  publicId: string;
}
async function player(provider: string, name: string): Promise<Player> {
  const { token } = await signIn(kit.env, "google", provider);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return { token, publicId };
}
const CODE = `T${"0".repeat(20)}1`;
const report = (from: Player, about: Player, patch: Partial<ChatReportOut> = {}): ChatReportOut => ({
  room: CODE,
  reporter: { publicId: from.publicId, displayName: "Sam" },
  reported: { publicId: about.publicId, displayName: "Frodo" },
  reason: "abuse",
  note: null,
  messages: [{ id: 4, seat: 0, name: "Frodo", at: 1_700_000_000_000, text: "rude", picked: true }],
  ...patch,
});
const moderate = (json: unknown, key: string | null = KEY) => send(kit.env, "POST", "/bot/moderate", { json, headers: key === null ? {} : { authorization: `Bearer ${key}` } });
const ticket = (who: Player, json: unknown) => send(kit.env, "POST", "/rooms/ticket", { token: who.token, json });
const rows = (sql: string): Record<string, unknown>[] => kit.db.rows(sql);

describe("the chat rules", () => {
  it("are accepted once: the first time is kept, and the next ticket says so", async () => {
    const frodo = await player("g-1", "Frodo");
    const before = await desk.redeemTicket(String((await ticket(frodo, { purpose: "open" })).at("ticket")));
    expect(before).toMatchObject({ ok: true, chat: { accepted: false, ban: null, blocked: [] } });
    expect(await desk.acceptChatRules(frodo.publicId)).toEqual({ ok: true });
    const first = rows("SELECT chat_rules_at FROM profiles WHERE public_id = '" + frodo.publicId + "'")[0]?.["chat_rules_at"];
    expect(typeof first).toBe("number");
    await desk.acceptChatRules(frodo.publicId);
    expect(rows("SELECT chat_rules_at FROM profiles WHERE public_id = '" + frodo.publicId + "'")[0]?.["chat_rules_at"]).toBe(first);
    const after = await desk.redeemTicket(String((await ticket(frodo, { purpose: "open" })).at("ticket")));
    expect(after).toMatchObject({ chat: { accepted: true } });
    expect(await desk.acceptChatRules("x".repeat(22))).toEqual({ ok: false });
  });

  it("carry the players the account blocked, as public ids", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    await send(kit.env, "POST", "/blocks", { token: frodo.token, json: { publicId: sam.publicId } });
    const answer = await desk.redeemTicket(String((await ticket(frodo, { purpose: "open" })).at("ticket")));
    expect(answer).toMatchObject({ chat: { blocked: [sam.publicId] } });
  });
});

describe("a chat report", () => {
  it("is stored with the room's lines and posted to the bot, and the reporter is not named to the reported", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    expect(await desk.reportChat(report(sam, frodo, { note: "again" }))).toEqual({ ok: true });
    await Promise.all(pending);
    const [stored] = rows("SELECT * FROM chat_reports");
    expect(stored).toMatchObject({ room_code: CODE, reporter_public_id: sam.publicId, reported_public_id: frodo.publicId, reason: "abuse", note: "again", state: "open" });
    expect(JSON.parse(String(stored?.["lines"]))).toHaveLength(1);
    expect(kit.bot.chatReports).toHaveLength(1);
    expect(kit.bot.chatReports[0]).toMatchObject({ id: stored?.["id"], reported: { publicId: frodo.publicId, name: "Frodo" }, reporter: { name: "Sam" }, table: CODE.slice(0, 8), reason: "abuse" });
  });

  it("is still stored when the bot is down, and refused from an unknown reporter, over the day's limit or too long", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    kit.bot.down = true;
    expect(await desk.reportChat(report(sam, frodo))).toEqual({ ok: true });
    await Promise.all(pending);
    expect(rows("SELECT id FROM chat_reports")).toHaveLength(1);
    expect(await desk.reportChat(report({ token: "", publicId: "y".repeat(22) }, frodo))).toEqual({ ok: false, reason: "unknown_player" });
    expect(await desk.reportChat(report(sam, frodo, { note: "x".repeat(30_000) }))).toEqual({ ok: false, reason: "too_big" });
    for (let at = 1; at < RATES.chatReport.max; at += 1) await desk.reportChat(report(sam, frodo));
    expect(await desk.reportChat(report(sam, frodo))).toEqual({ ok: false, reason: "rate_limited" });
  });

  it("goes with the reporter's account; a report about a deleted account stays, cut from it", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    await desk.reportChat(report(sam, frodo));
    await desk.reportChat(report(frodo, sam, { reporter: { publicId: frodo.publicId, displayName: "Frodo" }, reported: { publicId: sam.publicId, displayName: "Sam" } }));
    expect((await send(kit.env, "DELETE", "/account", { token: sam.token })).status).toBe(204);
    const left = rows("SELECT reporter_public_id, reported_id FROM chat_reports");
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ reporter_public_id: frodo.publicId, reported_id: null });
  });

  it("is deleted by the daily run after its time, and a ban after it ended", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    await desk.reportChat(report(sam, frodo));
    await moderate({ action: "ban", publicId: frodo.publicId, scope: "chat", days: 1, reason: "abuse", text: "" });
    const now = Date.now();
    await purgeChat(kit.env.DB, now + CHAT_REPORT_KEEP_MS + 1000);
    expect(rows("SELECT id FROM chat_reports")).toHaveLength(0);
    expect(rows("SELECT id FROM bans")).toHaveLength(1);
    await purgeChat(kit.env.DB, now + BAN_KEEP_MS + 2 * 86_400_000);
    expect(rows("SELECT id FROM bans")).toHaveLength(0);
  });
});

describe("POST /bot/moderate", () => {
  it("answers only the holder of the key", async () => {
    const frodo = await player("g-1", "Frodo");
    const body = { action: "ban", publicId: frodo.publicId, scope: "chat", days: 1, reason: "abuse", text: "" };
    expect((await moderate(body, null)).status).toBe(401);
    expect((await moderate(body, "wrong")).status).toBe(401);
    expect((await send(makeKit().env, "POST", "/bot/moderate", { json: body, headers: { authorization: `Bearer ${KEY}` } })).status).toBe(503);
    expect((await moderate(body)).status).toBe(200);
  });

  it("refuses a body that is not a ban, a lift, a name reset or a close, and an unknown player", async () => {
    const frodo = await player("g-1", "Frodo");
    for (const body of [{}, { action: "ban" }, { action: "ban", publicId: "short", scope: "chat", reason: "abuse" }, { action: "ban", publicId: frodo.publicId, scope: "all", reason: "abuse" }, { action: "ban", publicId: frodo.publicId, scope: "chat", reason: "rude" }, { action: "ban", publicId: frodo.publicId, scope: "chat", reason: "abuse", days: -1 }, { action: "nope", publicId: frodo.publicId }, { action: "close" }]) {
      expect((await moderate(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await moderate({ action: "ban", publicId: "z".repeat(22), scope: "chat", reason: "abuse" })).status).toBe(404);
  });

  it("bans from online play: the ticket is refused with the sentence, and chat only the chat", async () => {
    const frodo = await player("g-1", "Frodo");
    const done = await moderate({ action: "ban", publicId: frodo.publicId, scope: "chat", days: 2, reason: "hate", text: "  Slurs  at the table. " });
    expect(done.at("ok")).toBe(true);
    expect((await ticket(frodo, { purpose: "open" })).status).toBe(200);
    const desked = await desk.chatStatus(frodo.publicId);
    expect(desked.ban).toMatchObject({ scope: "chat", reason: "hate", text: "Slurs at the table." });
    expect(desked.ban?.until).toBeGreaterThan(Date.now());
    await moderate({ action: "ban", publicId: frodo.publicId, scope: "play", days: null, reason: "threat", text: "" });
    const refused = await ticket(frodo, { purpose: "open" });
    expect(refused.status).toBe(403);
    expect(refused.at("error")).toBe("banned");
    expect(refused.at("ban")).toEqual({ scope: "play", reason: "threat", text: "", until: null });
  });

  it("lifts a ban and resets a display name, and closes a report", async () => {
    const frodo = await player("g-1", "Frodo");
    const sam = await player("g-2", "Samwise");
    await moderate({ action: "ban", publicId: frodo.publicId, scope: "play", days: null, reason: "other", text: "" });
    expect((await moderate({ action: "lift", publicId: frodo.publicId, scope: "chat" })).at("ended")).toBe(0);
    expect((await moderate({ action: "lift", publicId: frodo.publicId })).at("ended")).toBe(1);
    expect((await ticket(frodo, { purpose: "open" })).status).toBe(200);
    expect((await moderate({ action: "resetName", publicId: frodo.publicId })).status).toBe(200);
    expect((await ticket(frodo, { purpose: "open" })).at("error")).toBe("no_name");
    await desk.reportChat(report(sam, frodo));
    const id = Number((rows("SELECT id FROM chat_reports")[0] as { id: number }).id);
    expect((await moderate({ action: "close", reportId: id })).at("ok")).toBe(true);
    expect(rows("SELECT state FROM chat_reports")[0]).toMatchObject({ state: "closed" });
  });

  it("holds the ban after the account is deleted: the same Google id that signs up again is refused", async () => {
    const frodo = await player("g-1", "Frodo");
    await moderate({ action: "ban", publicId: frodo.publicId, scope: "play", days: null, reason: "abuse", text: "Again." });
    expect((await send(kit.env, "DELETE", "/account", { token: frodo.token })).status).toBe(204);
        expect(JSON.stringify(rows("SELECT * FROM bans"))).not.toContain("google-sub-1");
    const again = await player("g-1", "Frodo");
    const refused = await ticket(again, { purpose: "open" });
    expect(refused.status).toBe(403);
    expect(refused.at("error")).toBe("banned");
  });
});
