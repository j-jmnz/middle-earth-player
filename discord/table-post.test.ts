// The post of an open table (table-post.ts): the embed's words, the link button, every mention off, nothing when no channel is set, and a refusal of an id or a link the bot does not know.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { editTable, postTable, tableMessage } from "./table-post.ts";

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild", TABLES_CHANNEL_ID: "tables" };
const input = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", hostName: "Bree-Anna", spectators: true, link: "https://ringsplayer.app/online/abc" };
afterEach(() => vi.unstubAllGlobals());

describe("tableMessage", () => {
  it("words the post as the design shows it", () => {
    expect(tableMessage("Journey Along the Anduin", { ...input, scenarioId: "x" })).toEqual({ title: "Open table: Journey Along the Anduin", description: "Bree-Anna waits for a second player. Normal difficulty. Spectators can watch.", footer: "This post shows the table's last state." });
    expect(tableMessage("S", { ...input, difficulty: null, spectators: false }).description).toBe("Bree-Anna waits for a second player.");
  });
  it("keeps the scenario, difficulty and host in every later state and says the state in words", () => {
    const words = { full: "This table is full.", started: "The game started.", over: "The game is over.", closed: "This table is closed." } as const;
    for (const [state, sentence] of Object.entries(words)) {
      const text = tableMessage("Journey Along the Anduin", input, state as keyof typeof words);
      expect(text).toEqual({ title: "Table: Journey Along the Anduin", description: `Hosted by Bree-Anna. Normal difficulty. ${sentence}`, footer: "This post shows the table's last state." });
    }
  });
});

describe("postTable", () => {
  it("posts an embed and a link button with no mention, and answers where it is", async () => {
    const fetched: { url: string; body: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      fetched.push({ url, body: init.body });
      return new Response(JSON.stringify({ id: "m1" }), { status: 200 });
    });
    expect(await postTable(env, input)).toEqual({ ok: true, channelId: "tables", messageId: "m1" });
    expect(fetched[0]?.url).toContain("/channels/tables/messages");
    const payload = JSON.parse(fetched[0]?.body ?? "{}");
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].title).toMatch(/^Open table: /);
    expect(payload.components[0].components[0]).toEqual({ type: 2, style: 5, label: "Join the table", url: input.link });
  });
  it("posts nothing with no channel, an unknown scenario or a link that is no address", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await postTable({ ...env, TABLES_CHANNEL_ID: undefined }, input)).toMatchObject({ ok: false, reason: "not-configured" });
    expect(await postTable(env, { ...input, scenarioId: "nope" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await postTable(env, { ...input, link: "javascript:alert(1)" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("says unavailable when Discord refuses", async () => {
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await postTable(env, input)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});

describe("editTable", () => {
  const edit = { channelId: "tables", messageId: "1234567890123456", state: "full" as const, table: input };
  function patch(status: number): { url: string; method: string; body: string }[] {
    const sent: { url: string; method: string; body: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { method: string; body: string }) => {
      sent.push({ url, method: init.method, body: init.body });
      return new Response("{}", { status });
    });
    return sent;
  }
  it("edits the message in place: no Join button once the seat cannot be taken, every mention off, and nothing deleted", async () => {
    const sent = patch(200);
    for (const state of ["full", "started", "over", "closed"] as const) expect(await editTable(env, { ...edit, state })).toEqual({ ok: true });
    expect(sent.map((call) => call.method)).toEqual(["PATCH", "PATCH", "PATCH", "PATCH"]);
    expect(sent[0]?.url).toContain("/channels/tables/messages/1234567890123456");
    for (const call of sent) {
      const payload = JSON.parse(call.body);
      expect(payload.components).toEqual([]);
      expect(payload.allowed_mentions).toEqual({ parse: [] });
    }
    expect(JSON.parse(sent[1]?.body ?? "{}").embeds[0].description).toBe("Hosted by Bree-Anna. Normal difficulty. The game started.");
  });
  it("gives the Join button back to a table that is open again", async () => {
    const sent = patch(200);
    await editTable(env, { ...edit, state: "open" });
    expect(JSON.parse(sent[0]?.body ?? "{}").components[0].components[0]).toMatchObject({ label: "Join the table", url: input.link });
  });
  it("answers gone for a message Discord no longer has, and does nothing more", async () => {
    const sent = patch(404);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await editTable(env, edit)).toMatchObject({ ok: false, reason: "gone" });
    expect(sent).toHaveLength(1);
  });
  it("answers unavailable when Discord fails, and edits nothing outside its channel or for an id it does not know", async () => {
    patch(500);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await editTable(env, edit)).toMatchObject({ ok: false, reason: "unavailable" });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await editTable(env, { ...edit, channelId: "other" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await editTable(env, { ...edit, messageId: "../x" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await editTable(env, { ...edit, state: "deleted" as "full" })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(await editTable(env, { ...edit, table: { ...input, scenarioId: "nope" } })).toMatchObject({ ok: false, reason: "unknown-id" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
