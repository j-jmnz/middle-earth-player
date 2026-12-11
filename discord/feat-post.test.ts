// Posting a feat to #feats and taking it back (feat-post.ts), with the card's drawing stubbed and every Discord request answered by a stub.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CardAssets } from "./card-render.ts";
import type { Env } from "./env.ts";
import { postFeat, removePost, removePosts, type PostInput } from "./feat-post.ts";

// Hoisted with the mock below, so the factory never reads it before it exists.
const { drawn } = vi.hoisted(() => ({ drawn: [] as string[] }));
vi.mock("./card-render.ts", () => ({
  renderCard: async (_fields: unknown, look: string) => {
    drawn.push(look);
    return new Uint8Array([137, 80, 78, 71]);
  },
}));

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild", FEATS_CHANNEL_ID: "feats" };
const assets = async (): Promise<CardAssets> => ({ wasm: new Uint8Array(), fonts: [], ground: () => null, badge: () => null });
const input: PostInput = {
  discordId: "42",
  existing: null,
  request: { kind: "feat", id: "the-three-hunters", earnedOn: { year: 2026, month: 12, day: 10 }, game: { scenarioId: "passage-through-mirkwood", seats: [["01001", "01005", "01004"]], difficulty: "Normal", rounds: 9 } },
};

type Call = { method: string; path: string; headers: Headers; body: BodyInit | null | undefined };
let calls: Call[];
// The answers in order, by "METHOD path" prefix; a function answers for one request.
let answers: Record<string, (() => Response)[]>;

beforeEach(() => {
  calls = [];
  answers = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname.replace("/api/v10", "");
    const method = init.method ?? "GET";
    calls.push({ method, path, headers: new Headers(init.headers), body: init.body });
    const next = answers[`${method} ${path}`]?.shift();
    if (!next) throw new Error(`unexpected ${method} ${path}`);
    return next();
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const member = () => Response.json({ nick: null, user: { username: "frodo", global_name: "Frodo Baggins" } });
const created = (id = "900") => () => Response.json({ id });
const refuse = (status: number, headers: Record<string, string> = {}) => () => new Response("no", { status, headers });
const sent = (call: Call | undefined): { payload: Record<string, unknown>; file: File } => {
  const form = call?.body as FormData;
  return { payload: JSON.parse(String(form.get("payload_json"))) as Record<string, unknown>, file: form.get("files[0]") as File };
};

describe("postFeat", () => {
  it("draws the look the request names, and Dark when it names none", async () => {
    drawn.length = 0;
    for (const look of ["light", "dark", undefined] as const) {
      answers = { "GET /guilds/guild/members/42": [member], "POST /channels/feats/messages": [created()] };
      await postFeat(env, { ...input, request: { ...input.request, ...(look ? { look } : {}) } }, assets);
    }
    expect(drawn).toEqual(["light", "dark", "dark"]);
  });

  it("posts the drawn card with the player's name as text, no mention, and the embed's fields", async () => {
    answers = { "GET /guilds/guild/members/42": [member], "POST /channels/feats/messages": [created()] };
    const outcome = await postFeat(env, input, assets);
    expect(outcome).toEqual({ ok: true, replaced: false, guildId: "guild", channelId: "feats", messageId: "900" });
    const call = calls.find((one) => one.method === "POST");
    const { payload, file } = sent(call);
    expect(payload["content"]).toBe("**Frodo Baggins** earned the feat **The Three Hunters**");
    expect(payload["allowed_mentions"]).toEqual({ parse: [] });
    expect(payload["attachments"]).toEqual([{ id: 0, filename: "card.png" }]);
    expect((payload["embeds"] as { image: { url: string }; fields: unknown[] }[])[0]?.image.url).toBe("attachment://card.png");
    expect((payload["embeds"] as { fields: unknown[] }[])[0]?.fields).toHaveLength(5);
    expect(file.name).toBe("card.png");
    expect(file.type).toBe("image/png");
    expect(call?.headers.get("authorization")).toBe("Bot bot-token");
    expect(call?.headers.get("user-agent")).toMatch(/^DiscordBot \(/);
  });

  it("refuses a player who is not a member, and posts nothing", async () => {
    answers = { "GET /guilds/guild/members/42": [refuse(404)] };
    expect(await postFeat(env, input, assets)).toMatchObject({ ok: false, reason: "not-member" });
    expect(calls.map((call) => call.method)).toEqual(["GET"]);
  });

  it("refuses while the channel or the server is unset, before any request", async () => {
    expect(await postFeat({ ...env, FEATS_CHANNEL_ID: undefined }, input, assets)).toMatchObject({ ok: false, reason: "channel-unset" });
    expect(await postFeat({ ...env, GUILD_ID: undefined }, input, assets)).toMatchObject({ ok: false, reason: "channel-unset" });
    expect(calls).toHaveLength(0);
  });

  it("refuses an id the bot does not know, before any request", async () => {
    expect(await postFeat(env, { ...input, request: { ...input.request, id: "nope" } }, assets)).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(calls).toHaveLength(0);
  });

  it("replaces an earlier post by editing its message with the new card", async () => {
    answers = { "GET /guilds/guild/members/42": [member], "PATCH /channels/feats/messages/777": [created("777")] };
    const outcome = await postFeat(env, { ...input, existing: { channelId: "feats", messageId: "777" } }, assets);
    expect(outcome).toEqual({ ok: true, replaced: true, guildId: "guild", channelId: "feats", messageId: "777" });
    expect(sent(calls.at(-1)).payload["attachments"]).toEqual([{ id: 0, filename: "card.png" }]);
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("replaces a Light post with a Dark one when the player shares again in the other look", async () => {
    answers = { "GET /guilds/guild/members/42": [member, member], "POST /channels/feats/messages": [created("777")], "PATCH /channels/feats/messages/777": [created("777")] };
    drawn.length = 0;
    expect(await postFeat(env, { ...input, request: { ...input.request, look: "light" } }, assets)).toMatchObject({ ok: true, replaced: false, messageId: "777" });
    const outcome = await postFeat(env, { ...input, request: { ...input.request, look: "dark" }, existing: { channelId: "feats", messageId: "777" } }, assets);
    expect(outcome).toEqual({ ok: true, replaced: true, guildId: "guild", channelId: "feats", messageId: "777" });
    expect(drawn).toEqual(["light", "dark"]);
  });

  it("posts a new message when the earlier one is gone", async () => {
    answers = { "GET /guilds/guild/members/42": [member], "PATCH /channels/feats/messages/777": [refuse(404)], "POST /channels/feats/messages": [created("901")] };
    expect(await postFeat(env, { ...input, existing: { channelId: "feats", messageId: "777" } }, assets)).toEqual({ ok: true, replaced: false, guildId: "guild", channelId: "feats", messageId: "901" });
  });

  it("deletes an earlier post in another channel and posts in the current one", async () => {
    answers = { "GET /guilds/guild/members/42": [member], "DELETE /channels/old/messages/5": [() => new Response(null, { status: 204 })], "POST /channels/feats/messages": [created("902")] };
    expect(await postFeat(env, { ...input, existing: { channelId: "old", messageId: "5" } }, assets)).toMatchObject({ ok: true, replaced: false, messageId: "902" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE", "POST"]);
  });

  it("reports an unavailable bot when Discord refuses the post, without throwing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers = { "GET /guilds/guild/members/42": [member], "POST /channels/feats/messages": [refuse(403)] };
    expect(await postFeat(env, input, assets)).toMatchObject({ ok: false, reason: "unavailable" });
  });

  it("waits out a short rate limit once and goes on", async () => {
    vi.useFakeTimers();
    answers = { "GET /guilds/guild/members/42": [refuse(429, { "retry-after": "1" }), member], "POST /channels/feats/messages": [created()] };
    const pending = postFeat(env, input, assets);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await pending).toMatchObject({ ok: true });
  });

  it("gives up on a long rate limit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers = { "GET /guilds/guild/members/42": [refuse(429, { "retry-after": "60" })] };
    expect(await postFeat(env, input, assets)).toMatchObject({ ok: false, reason: "unavailable" });
    expect(calls).toHaveLength(1);
  });
});

describe("removePost", () => {
  const post = { channelId: "feats", messageId: "900" };

  it("deletes the message", async () => {
    answers = { "DELETE /channels/feats/messages/900": [() => new Response(null, { status: 204 })] };
    expect(await removePost(env, post)).toEqual({ ok: true });
  });

  it("counts a message that is already gone as removed", async () => {
    answers = { "DELETE /channels/feats/messages/900": [refuse(404)] };
    expect(await removePost(env, post)).toEqual({ ok: true });
  });

  it("reports a failure so the player can try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers = { "DELETE /channels/feats/messages/900": [refuse(500)] };
    expect(await removePost(env, post)).toMatchObject({ ok: false });
  });
});

describe("removePosts", () => {
  it("deletes each message and counts the ones it could not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers = {
      "DELETE /channels/feats/messages/1": [() => new Response(null, { status: 204 })],
      "DELETE /channels/feats/messages/2": [refuse(500)],
      "DELETE /channels/feats/messages/3": [refuse(404)],
    };
    expect(await removePosts(env, [1, 2, 3].map((id) => ({ channelId: "feats", messageId: String(id) })))).toEqual({ failed: 1 });
  });
});
