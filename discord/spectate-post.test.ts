// The post of a game to watch (spectate-post.ts): the embed's words, the Watch button, the role mention only when a role is set, nothing when no channel is set, and a refusal of an id, a name or a link the bot does not know.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { editSpectate, postSpectate, spectateMessage } from "./spectate-post.ts";

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild", SPECTATE_CHANNEL_ID: "spectate" };
const input = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", names: ["Bree-Anna", "Gimli"] as [string, string], link: "https://ringsplayer.app/online/abc" };
afterEach(() => vi.unstubAllGlobals());

function capture(): { url: string; body: string }[] {
  const fetched: { url: string; body: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    fetched.push({ url, body: init.body });
    return new Response(JSON.stringify({ id: "m1" }), { status: 200 });
  });
  return fetched;
}

describe("spectateMessage", () => {
  it("words the post with the scenario, the two names and the difficulty", () => {
    expect(spectateMessage("Journey Along the Anduin", input)).toEqual({ title: "Watch: Journey Along the Anduin", description: "Bree-Anna and Gimli play. Normal difficulty.", footer: "This post shows the game's last state." });
    expect(spectateMessage("S", { ...input, difficulty: null }).description).toBe("Bree-Anna and Gimli play.");
  });
});

describe("postSpectate", () => {
  it("posts an embed and a Watch button and mentions nobody without a role", async () => {
    const fetched = capture();
    expect(await postSpectate(env, input)).toEqual({ ok: true, channelId: "spectate", messageId: "m1" });
    expect(fetched[0]?.url).toContain("/channels/spectate/messages");
    const payload = JSON.parse(fetched[0]?.body ?? "{}");
    expect(payload.content).toBeUndefined();
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].title).toMatch(/^Watch: /);
    expect(payload.components[0].components[0]).toEqual({ type: 2, style: 5, label: "Watch", url: input.link });
  });
  it("mentions the role and only the role when one is set", async () => {
    const fetched = capture();
    await postSpectate({ ...env, SPECTATE_ROLE_ID: "123456789" }, input);
    const payload = JSON.parse(fetched[0]?.body ?? "{}");
    expect(payload.content).toBe("<@&123456789>");
    expect(payload.allowed_mentions).toEqual({ roles: ["123456789"] });
  });
  it("mentions nobody for a role id that is not a number", async () => {
    const fetched = capture();
    await postSpectate({ ...env, SPECTATE_ROLE_ID: "everyone> @everyone" }, input);
    const payload = JSON.parse(fetched[0]?.body ?? "{}");
    expect(payload.content).toBeUndefined();
    expect(payload.allowed_mentions).toEqual({ parse: [] });
  });
  it("posts nothing with no channel, an unknown scenario, a bad name, a bad difficulty or a link that is no address", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await postSpectate({ ...env, SPECTATE_CHANNEL_ID: undefined }, input)).toMatchObject({ ok: false, reason: "not-configured" });
    expect(await postSpectate(env, { ...input, scenarioId: "nope" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, names: ["", "Gimli"] })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, names: ["x".repeat(21), "Gimli"] })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, names: ["[Watch](https://evil.example)", "Gimli"] })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, names: ["A\nB", "Gimli"] })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, names: ["A"] as unknown as [string, string] })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, difficulty: "<b>" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postSpectate(env, { ...input, link: "javascript:alert(1)" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("says unavailable when Discord refuses", async () => {
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await postSpectate(env, input)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});

describe("editSpectate", () => {
  const edit = { channelId: "spectate", messageId: "1234567890123456", state: "over" as const, game: input };
  it("takes the Watch button off an ended game, says its state in words and mentions nobody", async () => {
    const fetched = capture();
    expect(await editSpectate(env, edit)).toEqual({ ok: true });
    expect(fetched[0]?.url).toContain("/channels/spectate/messages/1234567890123456");
    const payload = JSON.parse(fetched[0]?.body ?? "{}");
    expect(payload.components).toEqual([]);
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].description).toBe("Bree-Anna and Gimli played. Normal difficulty. The game is over.");
    await editSpectate(env, { ...edit, state: "closed" });
    expect(JSON.parse(fetched[1]?.body ?? "{}").embeds[0].description).toContain("This table is closed.");
  });
  it("keeps the Watch button while the game is in play", async () => {
    const fetched = capture();
    await editSpectate(env, { ...edit, state: "playing" });
    expect(JSON.parse(fetched[0]?.body ?? "{}").components[0].components[0]).toMatchObject({ label: "Watch", url: input.link });
  });
  it("answers gone for a message Discord no longer has, and refuses a channel or an id it does not know", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await editSpectate(env, edit)).toMatchObject({ ok: false, reason: "gone" });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await editSpectate(env, { ...edit, channelId: "other" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await editSpectate(env, { ...edit, game: { ...input, names: ["<@1>", "Gimli"] } })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
