// The reminder (remind.ts): a direct message with the embed's words and a link button, no mention, a refusal of an id or link the bot does not know, and the plain answer when the player takes no direct message.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { REMIND_LABEL, REMIND_NOTE, REMIND_PHASE_WORDS, remind, remindAtWords, remindMessage } from "./remind.ts";

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild" };
const input = { discordId: "1000000000000000001", scenarioId: "a-journey-to-rhosgobel", senderName: "Aragorn", link: "https://ringsplayer.app/online/abc" };
afterEach(() => vi.unstubAllGlobals());

describe("remindMessage", () => {
  it("words the message as the design shows it", () => {
    expect(remindMessage("A Shadow of the Past", "Aragorn")).toEqual({ title: "Aragorn waits for you", description: "Your table in A Shadow of the Past waits for your decision.", footer: REMIND_NOTE });
  });
});

describe("where the table stands", () => {
  it("adds the round and the bot's own words for the phase to the description", () => {
    expect(remindMessage("A Shadow of the Past", "Aragorn", { round: 3, phase: "combat" }).description).toBe("Your table in A Shadow of the Past waits for your decision. It is round 3, the combat phase.");
    expect(remindMessage("A Shadow of the Past", "Aragorn").description).toBe("Your table in A Shadow of the Past waits for your decision.");
  });

  it("has words for every phase and prints nothing for a round or a phase it does not know", () => {
    for (const phase of Object.keys(REMIND_PHASE_WORDS)) expect(remindAtWords({ round: 1, phase: phase as keyof typeof REMIND_PHASE_WORDS })).toBe(`It is round 1, ${REMIND_PHASE_WORDS[phase as keyof typeof REMIND_PHASE_WORDS]}.`);
    for (const at of [{ round: 0, phase: "combat" }, { round: 100, phase: "combat" }, { round: 1.5, phase: "combat" }, { round: 2, phase: "<@everyone>" }, { round: 2, phase: "toString" }, undefined]) expect(remindAtWords(at as never)).toBeNull();
  });
});

describe("remind", () => {
  it("opens the direct message channel and posts an embed and a link button with no mention", async () => {
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      calls.push({ url, body: init.body });
      return new Response(JSON.stringify({ id: "900000000000000001" }), { status: 200 });
    });
    expect(await remind(env, input)).toEqual({ ok: true });
    expect(calls[0]?.url).toContain("/users/@me/channels");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ recipient_id: input.discordId });
    expect(calls[1]?.url).toContain("/channels/900000000000000001/messages");
    const payload = JSON.parse(calls[1]?.body ?? "{}");
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].title).toBe("Aragorn waits for you");
    expect(payload.components[0].components[0]).toEqual({ type: 2, style: 5, label: REMIND_LABEL, url: input.link });
    expect(calls).toHaveLength(2);
  });

  it("sends nothing for an id, a name, a scenario or a link the bot does not know", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const bad of [{ discordId: "x" }, { senderName: "<@everyone>" }, { scenarioId: "nope" }, { link: "javascript:alert(1)" }]) expect(await remind(env, { ...input, ...bad })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says dms-closed when Discord refuses the message with 50007, and unavailable for any other failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let step = 0;
    vi.stubGlobal("fetch", async () => (++step === 1 ? new Response(JSON.stringify({ id: "900000000000000001" }), { status: 200 }) : new Response(JSON.stringify({ code: 50007 }), { status: 403 })));
    expect(await remind(env, input)).toMatchObject({ ok: false, reason: "dms-closed" });
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    expect(await remind(env, input)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});
