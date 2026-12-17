// Moderating chat from Discord (mod-post.ts, moderate.ts, worker.ts): the post a report makes, the commands and the buttons, who may press them, and the call to the account server.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import commands from "./commands.json";
import type { Env } from "./env.ts";
import { buttonCall, commandCall } from "./moderate.ts";
import { buttonId, modComponents, modText, plain, postModReport, type ModReport } from "./mod-post.ts";
import worker from "./worker.ts";

const PID = "A".repeat(22);
const report: ModReport = {
  id: 12,
  reported: { publicId: PID, name: "Gimli" },
  reporter: { name: "Aragorn" },
  table: "zxVpon8s",
  reason: "abuse",
  note: "again",
  lines: [
    { name: "Gimli", at: Date.UTC(2026, 11, 15, 14, 2), text: "Keep Feint", picked: false },
    { name: "Gimli", at: Date.UTC(2026, 11, 15, 14, 5), text: "the *message* @everyone `x`", picked: true },
  ],
};
const base: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "1", MODERATION_CHANNEL_ID: "mods", ACCOUNTS_URL: "https://account.example", ACCOUNTS_MODERATION_KEY: "key" };
afterEach(() => vi.unstubAllGlobals());

describe("the post of a report", () => {
  it("names the players, the table, the picked lines with their times, the context count and the public id", () => {
    const text = modText(report);
    expect(text).toContain("**Report of a player**");
    expect(text).toContain("Reported: Gimli · By: Aragorn · Table: zxVpon8s · Reason: abuse");
    expect(text).toContain("1 message and 1 before:");
    expect(text).toContain("14:05 Gimli: the message @everyone x".replace("@everyone", "everyone"));
    expect(text).toContain(`public id: ${PID}`);
    expect(text).not.toContain("Keep Feint");
  });

  it("makes a line safe: no mention mark, fence or markdown, one space, cut", () => {
    expect(plain("a  `b` @c *d* _e_ ~f~ |g| >h\n\ni")).toBe("a b c d e f g h i");
    expect(plain("x".repeat(500))).toHaveLength(300);
  });

  it("has three buttons whose ids fit Discord's limit and read back", () => {
    const row = modComponents(report)[0] as { components: { custom_id: string; label: string }[] };
    expect(row.components.map((button) => button.label)).toEqual(["Ban", "Reset name", "Close"]);
    for (const button of row.components) expect(button.custom_id.length).toBeLessThan(100);
    expect(buttonCall(buttonId("ban", report))).toEqual({ action: "ban", publicId: PID, scope: "chat", days: 7, reason: "abuse", text: "", reportId: 12 });
    expect(buttonCall(buttonId("name", report))).toEqual({ action: "resetName", publicId: PID });
    expect(buttonCall(buttonId("close", report))).toEqual({ action: "close", reportId: 12 });
    expect(buttonCall("mod|ban|x|y|z")).toBeNull();
    expect(buttonCall("other")).toBeNull();
  });

  it("posts with every mention off, and nothing without a channel", async () => {
    const sent: { url: string; body: any }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => (sent.push({ url, body: JSON.parse(String(init.body)) }), new Response(JSON.stringify({ id: "1" }))));
    expect(await postModReport(base, report)).toEqual({ ok: true });
    expect(sent[0]?.url).toContain("/channels/mods/messages");
    expect(sent[0]?.body.allowed_mentions).toEqual({ parse: [] });
    expect(await postModReport({ ...base, MODERATION_CHANNEL_ID: undefined }, report)).toMatchObject({ ok: false, reason: "not-configured" });
    expect(sent).toHaveLength(1);
  });
});

describe("the commands", () => {
  it("are listed for Manage Messages in one server only, with the choices the account server knows", () => {
    for (const name of ["ban", "unban", "reset-name"]) {
      const command = commands.find((item) => item.name === name);
      expect(command?.default_member_permissions).toBe("8192");
      expect(command?.contexts).toEqual([0]);
    }
  });

  it("read into a call, or into the sentence that says what is wrong", () => {
    const options = (list: Record<string, unknown>) => Object.entries(list).map(([name, value]) => ({ name, value }));
    expect(commandCall("ban", options({ public_id: PID, scope: "play", reason: "hate", days: 3, text: "Slurs." }))).toEqual({ action: "ban", publicId: PID, scope: "play", days: 3, reason: "hate", text: "Slurs." });
    expect(commandCall("ban", options({ public_id: PID, scope: "chat", reason: "spam" }))).toMatchObject({ days: null });
    expect(commandCall("unban", options({ public_id: PID }))).toEqual({ action: "lift", publicId: PID });
    expect(commandCall("reset-name", options({ public_id: PID }))).toEqual({ action: "resetName", publicId: PID });
    expect(typeof commandCall("ban", options({ public_id: "short" }))).toBe("string");
    expect(typeof commandCall("ban", options({ public_id: PID, scope: "chat", reason: "rude" }))).toBe("string");
    expect(typeof commandCall("ban", options({ public_id: PID, scope: "chat", reason: "spam", days: 0 }))).toBe("string");
  });
});

describe("the bot", () => {
  let keys: CryptoKeyPair;
  let env: Env;
  beforeAll(async () => {
    keys = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey));
    env = { ...base, DISCORD_PUBLIC_KEY: [...raw].map((byte) => byte.toString(16).padStart(2, "0")).join("") };
  });

  async function run(interaction: unknown, signer = keys.privateKey) {
    const body = JSON.stringify(interaction);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, signer, new TextEncoder().encode(timestamp + body)));
    const request = new Request("https://bot.example/", { method: "POST", body, headers: { "x-signature-ed25519": [...signature].map((byte) => byte.toString(16).padStart(2, "0")).join(""), "x-signature-timestamp": timestamp } });
    const waited: Promise<unknown>[] = [];
    const response = await worker.fetch(request, env, { waitUntil: (work) => waited.push(work) });
    await Promise.all(waited);
    return { response, body: response.headers.get("content-type") === "application/json" ? ((await response.json()) as any) : await response.text() };
  }
  // The channel the reports are posted in (`MODERATION_CHANNEL_ID`): Manage Messages moderates there only.
  const channel = "mods";
  const moderator = { user: { id: "9", username: "elrond", global_name: null }, permissions: "8192" };
  const player = { ...moderator, permissions: "1024" };
  const slash = (name: string, options: { name: string; value: unknown }[], member = moderator, guild = "1") => ({ type: 2, token: "t", guild_id: guild, channel: { id: channel, type: 0 }, member, data: { type: 1, name, options } });
  const press = (customId: string, member = moderator) => ({ type: 3, token: "t", guild_id: "1", channel: { id: channel, type: 0 }, member, message: { content: modText(report) }, data: { custom_id: customId } });

  function stub(account: { status?: number; body?: unknown } = { body: { ok: true, until: 1_800_000_000_000 } }) {
    const calls: { url: string; auth: string | null; body: any }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
      const url = String(input);
      calls.push({ url, auth: new Headers(init.headers).get("authorization"), body: init.body ? JSON.parse(String(init.body)) : undefined });
      return url.startsWith("https://account.example") ? Response.json(account.body ?? { ok: true }, { status: account.status ?? 200 }) : Response.json({});
    });
    return calls;
  }

  it("bans by /ban: a private deferred answer, then one call to the account server with the key", async () => {
    const calls = stub();
    const done = await run(slash("ban", [{ name: "public_id", value: PID }, { name: "scope", value: "chat" }, { name: "reason", value: "abuse" }, { name: "days", value: 3 }]));
    expect(done.body).toMatchObject({ type: 5, data: { flags: 64 } });
    const account = calls.find((call) => call.url.startsWith("https://account.example"));
    expect(account?.url).toBe("https://account.example/bot/moderate");
    expect(account?.auth).toBe("Bearer key");
    expect(account?.body).toEqual({ action: "ban", publicId: PID, scope: "chat", days: 3, reason: "abuse", text: "" });
    const edit = calls.find((call) => call.url.includes("/messages/@original"));
    expect(edit?.body.content).toMatch(/^Banned from chat until /);
  });

  it("lets an administrator moderate anywhere, and refuses Manage Messages outside the moderation channel", async () => {
    stub();
    const options = [{ name: "public_id", value: PID }, { name: "scope", value: "chat" }, { name: "reason", value: "abuse" }];
    const elsewhere = { ...slash("ban", options), channel: { id: "5", type: 0 } };
    expect((await run(elsewhere)).body.data.content).toContain("moderation channel");
    const admin = { ...moderator, permissions: "8" };
    expect((await run({ ...elsewhere, member: admin })).body).toMatchObject({ type: 5 });
  });

  it("refuses a member without Manage Messages, another server and a bad signature, and calls nothing", async () => {
    const calls = stub();
    const options = [{ name: "public_id", value: PID }, { name: "scope", value: "chat" }, { name: "reason", value: "abuse" }];
    expect((await run(slash("ban", options, player))).body.data.content).toContain("moderation channel, can moderate chat");
    expect((await run(slash("ban", options, moderator, "2"))).body.data.content).toContain("only work on the Middle-Earth Player server");
    expect((await run(press(buttonId("ban", report), player))).body.data.content).toContain("Manage Messages");
    const other = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    expect((await run(slash("ban", options), other.privateKey)).response.status).toBe(401);
    expect(calls).toEqual([]);
  });

  it("answers the Ban button with the quick ban and writes who did it on the report; Close takes the buttons away", async () => {
    const calls = stub();
    const banned = await run(press(buttonId("ban", report)));
    expect(banned.body).toEqual({ type: 6 });
    expect(calls.find((call) => call.url.startsWith("https://account.example"))?.body).toMatchObject({ action: "ban", scope: "chat", days: 7, reason: "abuse", reportId: 12 });
    const edited = calls.find((call) => call.url.includes("/messages/@original"));
    expect(edited?.body.content).toContain("Banned from chat until");
    expect(edited?.body.content).toContain("By elrond.");
    expect(edited?.body.components).toBeUndefined();
    await run(press(buttonId("close", report)));
    expect(calls.filter((call) => call.url.includes("/messages/@original")).at(-1)?.body.components).toEqual([]);
  });

  it("tells the moderator when the account server does not know the player, and when it is not set up", async () => {
    stub({ status: 404, body: { error: "not_found" } });
    const unknown = await run(slash("reset-name", [{ name: "public_id", value: PID }]));
    expect(unknown.body).toMatchObject({ type: 5 });
    const calls = stub({ status: 404, body: {} });
    await run(slash("unban", [{ name: "public_id", value: PID }]));
    expect(calls.find((call) => call.url.includes("/messages/@original"))?.body.content).toBe("No player has that public id.");
    const unset = stub();
    env = { ...env, ACCOUNTS_MODERATION_KEY: undefined };
    await run(slash("unban", [{ name: "public_id", value: PID }]));
    expect(unset.find((call) => call.url.includes("/messages/@original"))?.body.content).toContain("not set up");
    expect(unset.some((call) => call.url.startsWith("https://account.example"))).toBe(false);
  });
});
