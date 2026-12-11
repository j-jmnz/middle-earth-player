// `/feats` end to end (feats-command.ts through worker.ts): Discord's signature made by a test key, the account server and Discord's REST answered by stubs, the card's drawing stubbed.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { ShareFields } from "../src/campaign/feats/share/fields.ts";
import commands from "./commands.json";
import type { Env } from "./env.ts";
import { NOT_LINKED } from "./feats-command.ts";
import { CUSTOM, type AccountFeats } from "./feats-view.ts";
import { FEAT_NAMES, PRINTED_NAMES } from "./share-names.generated.ts";
import { makeWorker } from "./worker.ts";

// The drawing is a stub handed to the Worker: no renderer, no `.wasm` file and no mock of a module another test file may have loaded.
const draw = vi.fn(async (_fields: ShareFields): Promise<Uint8Array> => new Uint8Array([137, 80, 78, 71]));
const worker = makeWorker(draw);

let keys: CryptoKeyPair;
let env: Env;

beforeAll(async () => {
  keys = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey));
  const publicKey = [...raw].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  env = {
    DISCORD_PUBLIC_KEY: publicKey,
    DISCORD_APPLICATION_ID: "100",
    DISCORD_BOT_TOKEN: "bot",
    GITHUB_TOKEN: "gh",
    GITHUB_WEBHOOK_SECRET: "hook",
    GITHUB_REPO: "owner/repo",
    GUILD_ID: "1",
    FEATS_CHANNEL_ID: "feats",
    ACCOUNTS_URL: "https://accounts.example",
    ACCOUNTS_READ_KEY: "the-key",
  };
});

type Call = { method: string; url: string; headers: Headers; body: unknown };
let calls: Call[];
// The accounts by Discord id: what the stubbed account server knows. `read` answers a request in its own way when set.
let accounts: Record<string, AccountFeats>;
let limited = false;
let down = false;
let refusal = 0;

beforeEach(() => {
  calls = [];
  accounts = {};
  limited = false;
  down = false;
  refusal = 0;
  vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    const body = typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : init.body;
    calls.push({ method: init.method ?? "GET", url, headers: new Headers(init.headers), body });
    if (url === "https://accounts.example/bot/feats") {
      if (down) return new Response("boom", { status: 500 });
      if (refusal) return Response.json({ error: "refused" }, { status: refusal });
      const { discordId, share } = body as { discordId: string; share?: boolean };
      const account = accounts[discordId];
      if (!account) return Response.json({ linked: false });
      if (share && limited) return Response.json({ linked: true, limited: { retryAfter: 1800 } });
      return Response.json({ linked: true, ...account });
    }
    if (url.endsWith("/channels/feats/messages")) return Response.json({ id: "900" });
    return Response.json({});
  });
});
afterEach(() => vi.unstubAllGlobals());

async function signed(interaction: unknown): Promise<Request> {
  const body = JSON.stringify(interaction);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, keys.privateKey, new TextEncoder().encode(timestamp + body)));
  const hex = [...signature].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return new Request("https://bot.example/", { method: "POST", body, headers: { "x-signature-ed25519": hex, "x-signature-timestamp": timestamp } });
}

async function run(interaction: unknown, over: Partial<Env> = {}): Promise<{ response: Response; body: any }> {
  const waited: Promise<unknown>[] = [];
  const response = await worker.fetch(await signed(interaction), { ...env, ...over }, { waitUntil: (promise) => waited.push(promise) });
  const body = response.headers.get("content-type") === "application/json" ? await response.json() : await response.text();
  await Promise.all(waited);
  return { response, body };
}

const FRODO = { nick: null, user: { id: "55", username: "frodo", global_name: "Frodo Baggins" }, permissions: "0" };
const command = (member: unknown = FRODO, guild = "1") => ({ type: 2, token: "tok", guild_id: guild, member, data: { type: 1, name: "feats" } });
const click = (custom_id: string, extra: object = {}, member: unknown = FRODO) => ({ type: 3, token: "tok", guild_id: "1", member, data: { custom_id, component_type: 2, ...extra } });

const T = Date.UTC(2026, 11, 1);
const stone = Object.keys(FEAT_NAMES).filter((id) => FEAT_NAMES[id]?.[2] === "Stone");
const lines = Object.keys(PRINTED_NAMES);
const frodoHas: AccountFeats = { feats: stone.slice(0, 3).map((id, at) => ({ id, earnedAt: T + at * 1000 })), printed: [{ id: lines[0] ?? "", tickedAt: T }], lastUpload: T + 9000 };

const edits = () => calls.filter((call) => call.method === "PATCH" && call.url === "https://discord.com/api/v10/webhooks/100/tok/messages/@original");
const reads = () => calls.filter((call) => call.url === "https://accounts.example/bot/feats");
const lastEdit = () => edits().at(-1)?.body as any;

describe("the command", () => {
  it("is a chat command for the guild, visible to every member, with no option that could name a member", () => {
    const feats = commands.find((one) => one.name === "feats") as Record<string, unknown>;
    expect(feats["type"]).toBe(1);
    expect(feats["contexts"]).toEqual([0]);
    expect(feats).not.toHaveProperty("default_member_permissions");
    expect(feats).not.toHaveProperty("options");
    expect(commands.find((one) => one.name === "issue")).toHaveProperty("default_member_permissions", "8192");
  });
});

describe("/feats", () => {
  it("answers at once with a deferred reply only the member sees, then edits it with the summary and three buttons", async () => {
    accounts["55"] = frodoHas;
    const { body } = await run(command());
    expect(body).toEqual({ type: 5, data: { flags: 64 } });
    const reply = lastEdit();
    expect(reply.embeds[0].title).toBe("Your feats");
    expect(reply.embeds[0].fields[0].name).toBe(`Stone · 3 of ${stone.length}`);
    expect(reply.components[0].components.map((button: { label: string; custom_id: string }) => [button.label, button.custom_id])).toEqual([["Achievements", CUSTOM.achievements], ["Show one feat", CUSTOM.one], ["Show in #feats", CUSTOM.show]]);
    expect(reply.allowed_mentions).toEqual({ parse: [] });
    // Nothing public: the channel was not written to.
    expect(calls.some((call) => call.url.endsWith("/channels/feats/messages"))).toBe(false);
  });

  it("reads the account of the id Discord gives, with the bot's key, and nothing else", async () => {
    accounts["55"] = frodoHas;
    await run(command());
    expect(reads()).toHaveLength(1);
    expect(reads()[0]?.body).toEqual({ discordId: "55" });
    expect(reads()[0]?.headers.get("authorization")).toBe("Bearer the-key");
  });

  it("tells a member with no linked account where to sign in", async () => {
    await run(command());
    expect(lastEdit().content).toBe(NOT_LINKED);
    expect(lastEdit().content).toContain("Settings");
    expect(lastEdit().embeds).toEqual([]);
  });

  it("refuses another server, and asks for no Manage Messages in this one", async () => {
    const other = await run(command(FRODO, "999"));
    expect(other.body.data.content).toBe("I only work on the Middle-Earth Player server.");
    expect(reads()).toHaveLength(0);
    const none = await run(command(FRODO), { GUILD_ID: undefined });
    expect(none.body.data.content).toBe("I only work on the Middle-Earth Player server.");
    accounts["55"] = frodoHas;
    expect((await run(command({ ...FRODO, permissions: undefined }))).body.type).toBe(5);
  });

  it("says so when the account server is not set up or does not answer", async () => {
    await run(command(), { ACCOUNTS_URL: undefined });
    expect(lastEdit().content).toContain("not set up");
    // The account server has no key (503) or another key (401): the keys are not set up, and a later try does not help.
    for (const status of [503, 401]) {
      refusal = status;
      await run(command());
      expect(lastEdit().content).toContain("not set up");
    }
    refusal = 0;
    down = true;
    await run(command());
    expect(lastEdit().content).toContain("could not read your feats");
  });
});

describe("the buttons", () => {
  it("Achievements lists the ticked lines by list with each list's count", async () => {
    accounts["55"] = frodoHas;
    const { body } = await run(click(CUSTOM.achievements));
    expect(body).toEqual({ type: 5, data: { flags: 64 } });
    const fields = lastEdit().embeds[0].fields as { name: string; value: string }[];
    expect(fields[0]?.name).toMatch(/^Ered Mithrin · 1 of \d+$/);
    expect(fields[0]?.value).toContain(PRINTED_NAMES[lines[0] ?? ""]?.[0]);
  });

  it("reads the member from the interaction on every click, never from the button's id", async () => {
    accounts["55"] = frodoHas;
    accounts["66"] = { feats: [{ id: stone[0] ?? "", earnedAt: T }], printed: [], lastUpload: null };
    const sam = { nick: "Sam", user: { id: "66", username: "sam" }, permissions: "0" };
    // Sam clicks a button on Frodo's message: the interaction names Sam, so the answer is Sam's.
    await run(click(CUSTOM.achievements, {}, sam));
    expect(reads().at(-1)?.body).toEqual({ discordId: "66" });
    // A custom id that carries an id is not one of the bot's buttons and reads nothing.
    const before = reads().length;
    const forged = await run(click(`${CUSTOM.achievements}:55`, {}, sam));
    expect(forged.response.status).toBe(400);
    expect(reads()).toHaveLength(before);
  });

  it("Show one feat shows menus of the earned feats, newest first, and a pick draws that feat's card", async () => {
    accounts["55"] = frodoHas;
    await run(click(CUSTOM.one));
    const rows = lastEdit().components as { components: { options: { value: string; label: string }[] }[] }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.components[0]?.options.map((option) => option.value)).toEqual(frodoHas.feats.map((row) => row.id).reverse());
    const picked = frodoHas.feats[1]?.id ?? "";
    calls.length = 0;
    await run(click(`${CUSTOM.pick}0`, { component_type: 3, values: [picked] }));
    expect(draw).toHaveBeenCalled();
    const fields = draw.mock.calls.at(-1)?.[0];
    expect([fields?.name, fields?.game, fields?.earnedOn]).toEqual([FEAT_NAMES[picked]?.[0], null, { year: 2026, month: 12, day: 1 }]);
    const form = edits().at(-1)?.body as FormData;
    const payload = JSON.parse(String(form.get("payload_json"))) as { embeds: { image: { url: string }; title: string }[]; allowed_mentions: unknown };
    expect(payload.embeds[0]?.image.url).toBe("attachment://card.png");
    expect(payload.embeds[0]?.title).toBe(FEAT_NAMES[picked]?.[0]);
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect((form.get("files[0]") as File).name).toBe("card.png");
  });

  it("draws no card for a feat the member has not earned, one the lists do not know, or one picked with no value", async () => {
    draw.mockClear();
    accounts["55"] = frodoHas;
    for (const values of [[stone[5] ?? ""], ["no-such-feat"], []]) {
      await run(click(`${CUSTOM.pick}0`, { component_type: 3, values }));
      expect(lastEdit().content).toBe("That feat is not one you have earned.");
    }
    expect(draw).not.toHaveBeenCalled();
  });

  it("Show in #feats posts the summary to the feats channel from any channel, names the member as text, pings no one, and tells the member", async () => {
    accounts["55"] = frodoHas;
    const { body } = await run({ ...click(CUSTOM.show), channel_id: "somewhere-else", channel: { id: "somewhere-else", type: 0 } });
    expect(body).toEqual({ type: 5, data: { flags: 64 } });
    expect(reads()[0]?.body).toEqual({ discordId: "55", share: true });
    const post = calls.find((call) => call.url === "https://discord.com/api/v10/channels/feats/messages");
    const payload = post?.body as { content: string; embeds: { title: string; fields: unknown[] }[]; allowed_mentions: unknown; components?: unknown };
    expect(payload.content).toBe("**Frodo Baggins** shows their feats");
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0]?.title).toBe("Feats");
    expect(payload.components).toBeUndefined();
    expect(lastEdit().content).toBe("Shown in <#feats>. [Go to the post](https://discord.com/channels/1/feats/900)");
    expect(calls.filter((call) => call.url.includes("/channels/")).every((call) => call.url.includes("/channels/feats/"))).toBe(true);
  });

  it("writes a member's name as plain text, so a name with a mention or markdown pings no one", async () => {
    accounts["55"] = frodoHas;
    await run(click(CUSTOM.show, {}, { ...FRODO, nick: "@everyone **big**" }));
    const post = calls.find((call) => call.url.endsWith("/channels/feats/messages"))?.body as { content: string };
    expect(post.content).toBe("**\\@everyone \\*\\*big\\*\\*** shows their feats");
  });

  it("limits the public copies of an account: over the rate the member is told and nothing is posted", async () => {
    accounts["55"] = frodoHas;
    limited = true;
    await run(click(CUSTOM.show));
    expect(lastEdit().content).toBe("You showed your feats in #feats a few times already. Try again in 30 minutes.");
    expect(calls.some((call) => call.url.endsWith("/channels/feats/messages"))).toBe(false);
  });

  it("posts nothing for a member with no account or no feat, and says the channel is unset when it is", async () => {
    await run(click(CUSTOM.show));
    expect(lastEdit().content).toBe(NOT_LINKED);
    accounts["55"] = { feats: [], printed: [], lastUpload: null };
    await run(click(CUSTOM.show));
    expect(lastEdit().content).toContain("no feats");
    accounts["55"] = frodoHas;
    await run(click(CUSTOM.show), { FEATS_CHANNEL_ID: undefined });
    expect(lastEdit().content).toBe("The bot has no #feats channel set.");
    expect(calls.some((call) => call.url.endsWith("/messages") && call.method === "POST")).toBe(false);
  });

  it("tells the member when the bot may not post in the channel", async () => {
    accounts["55"] = frodoHas;
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => (String(url).endsWith("/channels/feats/messages") ? new Response("no", { status: 403 }) : real(url, init)));
    await run(click(CUSTOM.show));
    expect(lastEdit().content).toContain("may not post");
  });

  it("refuses a click from another server", async () => {
    const { body } = await run({ ...click(CUSTOM.one), guild_id: "999" });
    expect(body.data.content).toBe("I only work on the Middle-Earth Player server.");
    expect(reads()).toHaveLength(0);
  });
});
