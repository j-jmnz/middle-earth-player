// Posting a fault report to its channel (report-post.ts): the text and the JSON file, every mention off, and nothing when no channel is set.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { postReport, REPORT_FILE } from "./report-post.ts";

const env: Env = { DISCORD_PUBLIC_KEY: "k", DISCORD_APPLICATION_ID: "1", DISCORD_BOT_TOKEN: "bot-token", GITHUB_TOKEN: "g", GITHUB_WEBHOOK_SECRET: "w", GITHUB_REPO: "o/r", GUILD_ID: "guild", FAULT_REPORTS_CHANNEL_ID: "reports" };
afterEach(() => vi.unstubAllGlobals());

describe("postReport", () => {
  it("posts the text and the file with no mention", async () => {
    const fetched: { url: string; body: FormData }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: { body: FormData }) => {
      fetched.push({ url, body: init.body });
      return new Response(JSON.stringify({ id: "1" }), { status: 200 });
    });
    expect(await postReport(env, { summary: "Table fault: difference at 4", json: "{\"a\":1}" })).toEqual({ ok: true });
    expect(fetched[0]?.url).toContain("/channels/reports/messages");
    const payload = JSON.parse(String(fetched[0]?.body.get("payload_json")));
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.content).toBe("Table fault: difference at 4");
    const file = fetched[0]?.body.get("files[0]") as File;
    expect(file.name).toBe(REPORT_FILE);
    expect(await file.text()).toBe("{\"a\":1}");
  });
  it("posts nothing when no channel is set", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await postReport({ ...env, FAULT_REPORTS_CHANNEL_ID: undefined }, { summary: "s", json: "{}" })).toMatchObject({ ok: false, reason: "not-configured" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("says unavailable when Discord refuses", async () => {
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await postReport(env, { summary: "s", json: "{}" })).toMatchObject({ ok: false, reason: "unavailable" });
  });
});
