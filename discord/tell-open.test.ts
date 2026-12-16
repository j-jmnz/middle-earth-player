// The direct message about an opened public table (tell-open.ts): the embed's words, the link button, no mention, a refusal of an id, a name or a link the bot does not know, and the plain answers when the player takes no direct message or Discord fails.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { TELL_LABEL, TELL_NOTE, tellOpen, tellOpenMessage } from "./tell-open.ts";

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild" };
const input = { discordId: "1000000000000000001", scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", hostName: "Aragorn", link: "https://ringsplayer.app/online/abc" };
afterEach(() => vi.unstubAllGlobals());

describe("tellOpenMessage", () => {
  it("words the message with the scenario, the host and the difficulty, and says why the player got it", () => {
    expect(tellOpenMessage("A Journey to Rhosgobel", input)).toEqual({ title: "A public table opened: A Journey to Rhosgobel", description: "Aragorn waits for a second player. Normal difficulty.", footer: TELL_NOTE });
    expect(tellOpenMessage("S", { ...input, difficulty: null }).description).toBe("Aragorn waits for a second player.");
    expect(TELL_NOTE).toContain("at most three a day");
  });

  it("makes the characters of a name that Discord reads as markdown plain", () => {
    expect(tellOpenMessage("S", { ...input, hostName: "A_B*c" }).description).toBe("A\\_B\\*c waits for a second player. Normal difficulty.");
  });
});

describe("tellOpen", () => {
  it("opens the direct message channel and posts an embed and a Join button with no mention", async () => {
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      calls.push({ url, body: init.body });
      return new Response(JSON.stringify({ id: "900000000000000001" }), { status: 200 });
    });
    expect(await tellOpen(env, input)).toEqual({ ok: true });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ recipient_id: input.discordId });
    expect(calls[1]?.url).toContain("/channels/900000000000000001/messages");
    const payload = JSON.parse(calls[1]?.body ?? "{}");
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.components[0].components[0]).toEqual({ type: 2, style: 5, label: TELL_LABEL, url: input.link });
    expect(payload.embeds[0].title).toMatch(/^A public table opened: /);
  });

  it("sends nothing for an id, a scenario, a difficulty, a name or a link it does not know", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const bad of [{ discordId: "me" }, { scenarioId: "nope" }, { difficulty: "<@everyone>" }, { hostName: "<@1>" }, { link: "javascript:alert(1)" }]) expect(await tellOpen(env, { ...input, ...bad })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says dms-closed when Discord refuses with 50007, and unavailable for any other failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ code: 50007 }), { status: 403 }));
    expect(await tellOpen(env, input)).toMatchObject({ ok: false, reason: "dms-closed" });
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    expect(await tellOpen(env, input)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});
