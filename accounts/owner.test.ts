// The owner's statistics page (routes-owner.ts): it signs in through the Discord callback and shows the stats Worker's read to the owner's Discord account only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HERO_NAMES, SCENARIO_NAMES } from "../discord/share-names.generated.ts";
import type { OwnerGame, OwnerStats } from "../stats/owner-types.ts";
import { jsonBlock } from "./owner-page.ts";
import { namesOf } from "./routes-owner.ts";
import { STATE_MS } from "./limits.ts";
import { sealGo, sealState } from "./store-pending.ts";
import { browse, makeKit, pkce, send, stubProviders, type Kit } from "./test-kit.ts";

const OWNER = "discord-owner-id";

const [hero1, hero2] = Object.keys(HERO_NAMES);
const [scenario] = Object.keys(SCENARIO_NAMES);
const game: OwnerGame = {
  day: "2026-12-16",
  scenario,
  kind: "standalone",
  difficulty: "Normal",
  modeCard: null,
  seats: 1,
  lineups: [`${hero1},${hero2}`],
  decks: "own",
  result: "won",
  lossCause: null,
  rounds: 6,
  score: 110,
  threats: [37],
  minutes: 40,
  engine: 3,
  heroesDestroyed: 0,
  verified: false,
  enemies: [["</script><b>", 2]],
  feats: [],
};

const read: OwnerStats = {
  readAt: Date.UTC(2026, 11, 17),
  counters: [
    { period: "day", slot: "2026-12-16", app: "phone", version: "1.4.0", n: 40 },
    { period: "day", slot: "2026-12-16", app: "desktop", version: "1.4.0", n: 9 },
    { period: "month", slot: "2026-12", app: "phone", version: "1.4.0", n: 61 },
    { period: "ever", slot: "ever", app: "phone", version: "1.4.0", n: 61 },
    { period: "ever", slot: "ever", app: "desktop", version: "1.4.0", n: 19 },
  ],
  games: [game],
  gamesTotal: 1,
  online: [{ day: "2026-12-16", scenario: "passage-through-mirkwood", difficulty: "Normal", isPublic: true, end: "lost", cause: "threat", rounds: 7, minutes: 55 }],
  onlineTotal: 1,
  totals: null,
};

/** The data block of a page, read back. */
function dataOf(html: string): unknown {
  const match = /<script id="owner-data" type="application\/json">(.*?)<\/script>/s.exec(html);
  return match ? JSON.parse(match[1]) : null;
}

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
    const csp = page.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    // The one script runs by a nonce made for this answer; nothing else may run.
    const nonce = /script-src 'nonce-([^']+)'/.exec(csp)?.[1] ?? "";
    expect(nonce.length).toBeGreaterThan(16);
    expect(page.text).toContain(`<script nonce="${nonce}">`);
    expect(page.text.match(/<script/g)).toHaveLength(2);
    expect(dataOf(page.text)).toEqual({ stats: read, names: { heroes: { [hero1]: HERO_NAMES[hero1][0], [hero2]: HERO_NAMES[hero2][0] }, scenarios: { [scenario]: SCENARIO_NAMES[scenario][0] }, feats: {} } });
    // A value cannot close the data block.
    expect(page.text).not.toContain("</script><b>");
  });

  it("refuses any other Discord account, and shows it nothing", async () => {
    const state = await start();
    const page = await send(kit.env, "GET", `/callback/discord?state=${encodeURIComponent(state)}&code=other-code`);
    expect(page.status).toBe(403);
    expect(page.text).toContain("for the project's owner only");
    expect(page.text).not.toContain("owner-data");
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
    expect(asSignIn.text).not.toContain("owner-data");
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
    expect(page.text).not.toContain("owner-data");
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
  it("names only the heroes, scenarios and feats the games hold, and leaves an unknown id to show as it is", () => {
    const names = namesOf({ ...read, games: [{ ...game, lineups: [`${hero1},unknown-hero`], feats: ["the-road-goes-ever-on"] }] });
    expect(names.heroes).toEqual({ [hero1]: HERO_NAMES[hero1][0] });
    expect(names.scenarios).toEqual({ [scenario]: SCENARIO_NAMES[scenario][0] });
    expect(names.feats["the-road-goes-ever-on"]).toBe("The Road Goes Ever On");
  });

  it("writes JSON that no value can end early", () => {
    const block = jsonBlock({ name: "</script><script>alert(1)</script>" });
    expect(block).not.toContain("<");
    expect(JSON.parse(block)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
