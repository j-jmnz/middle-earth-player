// The owner's statistics page (routes-owner.ts): it signs in through the Discord callback and shows the stats Worker's read to the owner's Discord account only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OwnerStats } from "../stats/owner-types.ts";
import { statsHtml } from "./routes-owner.ts";
import { STATE_MS } from "./limits.ts";
import { sealGo, sealState } from "./store-pending.ts";
import { browse, makeKit, pkce, send, stubProviders, type Kit } from "./test-kit.ts";

const OWNER = "discord-owner-id";

const read: OwnerStats = {
  readAt: Date.UTC(2026, 11, 17),
  counters: [
    { period: "day", slot: "2026-12-16", app: "phone", version: "1.4.0", n: 40 },
    { period: "day", slot: "2026-12-16", app: "desktop", version: "1.4.0", n: 9 },
    { period: "month", slot: "2026-12", app: "phone", version: "1.4.0", n: 61 },
    { period: "ever", slot: "ever", app: "phone", version: "1.4.0", n: 61 },
    { period: "ever", slot: "ever", app: "desktop", version: "1.4.0", n: 19 },
  ],
  days: [{ day: "2026-12-16", games: 7, wins: 2, verified: 3 }],
  totals: null,
};

let kit: Kit;

beforeEach(() => {
  kit = makeKit({ OWNER_DISCORD_ID: OWNER });
  kit.stats.owner = read;
  stubProviders({
    "owner-code": { provider: "discord", id: OWNER, label: "Owner" },
    "other-code": { provider: "discord", id: "someone-else", label: "Someone" },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Opens the page and follows it to Discord: the state Discord would send back. */
async function start(): Promise<string> {
  const reply = await send(kit.env, "GET", "/owner/stats");
  expect(reply.status).toBe(302);
  const to = new URL(reply.headers.get("location") ?? "");
  expect(to.host).toBe("discord.com");
  expect(to.searchParams.get("scope")).toBe("identify");
  // The sign-in's own callback, so the Discord application needs no other redirect.
  expect(to.searchParams.get("redirect_uri")).toBe("https://account.example/callback/discord");
  return to.searchParams.get("state") ?? "";
}

describe("GET /owner/stats", () => {
  it("shows the statistics to the owner's Discord account, with no store or cache", async () => {
    const state = await start();
    const page = await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=owner-code`);
    expect(page.status).toBe(200);
    expect(page.headers.get("cache-control")).toBe("no-store");
    expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(page.text).toContain("Devices ever");
    expect(page.text).toContain("<td>2026-12-16</td><td class=\"n\">49</td>");
  });

  it("refuses any other Discord account, and shows it nothing", async () => {
    const state = await start();
    const page = await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=other-code`);
    expect(page.status).toBe(403);
    expect(page.text).toContain("for the project's owner only");
    expect(page.text).not.toContain("Devices");
  });

  it("uses a state once", async () => {
    const state = await start();
    await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=owner-code`);
    expect((await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=owner-code`)).status).toBe(400);
  });

  it("gives the page to no sign-in state or confirm value, and no sign-in to an owner state", async () => {
    const key = kit.env.GRANT_KEY ?? "";
    const signInState = await sealState(key, { provider: "discord", challenge: (await pkce()).challenge, returnKind: "app", linkAccountId: null, place: null }, Date.now());
    const asSignIn = await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(signInState)}&code=owner-code`);
    expect(asSignIn.text).not.toContain("Devices");
    const go = await sealGo(key, "app", "claim", null, Date.now());
    expect((await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(go)}&code=owner-code`)).status).toBe(400);
    // An owner state is no confirm value and no Google state.
    const owner = await start();
    expect((await send(kit.env, "POST", "/continue", { body: `value=${encodeURIComponent(owner)}`, headers: { "content-type": "application/x-www-form-urlencoded" } })).status).toBe(400);
    expect((await send(kit.env, "GET", `/callback/google?state=${encodeURIComponent(owner)}&code=owner-code`)).status).toBe(400);
  });

  it("refuses an expired owner state and a refusal at Discord, and spends the state", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const old = await start();
    vi.setSystemTime(Date.now() + STATE_MS + 1);
    expect((await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(old)}&code=owner-code`)).status).toBe(400);
    vi.useRealTimers();
    const state = await start();
    expect((await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&error=access_denied`)).status).toBe(403);
    expect((await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=owner-code`)).status).toBe(400);
  });

  it("shows no data when the stats Worker fails", async () => {
    kit.stats.down = true;
    const state = await start();
    const page = await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=owner-code`);
    expect(page.status).toBe(503);
    expect(page.text).not.toContain("Devices");
  });

  it("answers 503 while the owner's id is unset", async () => {
    const bare = makeKit();
    expect((await send(bare.env, "GET", "/owner/stats")).status).toBe(503);
  });

  it("leaves the players' sign-in through the same callback as it was", async () => {
    const flow = await browse(kit.env, "discord", "other-code");
    expect(flow.claim).not.toBe("");
  });
});

describe("the page", () => {
  it("sums the kinds of app of each slot and escapes every value", () => {
    const html = statsHtml({ ...read, counters: [...read.counters, { period: "ever", slot: "ever", app: "<web>", version: "1&2", n: 1 }] });
    expect(html).toContain("<td>ever</td><td class=\"n\">81</td>");
    expect(html).toContain("&lt;web&gt;");
    expect(html).toContain("1&amp;2");
    expect(html).not.toContain("<web>");
  });
});
