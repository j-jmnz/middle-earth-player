// The sign-in: the state, the callback, the one-use grant and the PKCE check, with the providers answered by a stub.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GRANT_MS, STATE_MS } from "./limits.ts";
import { browse, makeKit, pkce, send, stubProviders, WEB_ORIGIN, type Kit } from "./test-kit.ts";

let kit: Kit;

beforeEach(() => {
  kit = makeKit();
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("GET /sign-in/<provider>", () => {
  it("sends the browser to Google with the scopes openid and email and a state, and to Discord with identify", async () => {
    const google = await send(kit.env, "GET", `/sign-in/google?challenge=${(await pkce()).challenge}&return=web`);
    const to = new URL(google.headers.get("location") ?? "");
    expect(google.status).toBe(302);
    expect(to.origin + to.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(to.searchParams.get("scope")).toBe("openid email");
    expect(to.searchParams.get("client_id")).toBe("google-app");
    expect(to.searchParams.get("redirect_uri")).toBe("https://account.example/callback/google");
    expect(to.searchParams.get("response_type")).toBe("code");
    expect(to.searchParams.get("state")?.length).toBeGreaterThan(30);

    const discord = await send(kit.env, "GET", `/sign-in/discord?challenge=${(await pkce()).challenge}&return=app`);
    const toDiscord = new URL(discord.headers.get("location") ?? "");
    expect(toDiscord.host).toBe("discord.com");
    expect(toDiscord.searchParams.get("scope")).toBe("identify");
  });

  it("refuses a challenge that is not a SHA-256, a return kind that is not one of three, and a provider that does not exist", async () => {
    expect((await send(kit.env, "GET", "/sign-in/google?challenge=short&return=web")).status).toBe(400);
    const { challenge } = await pkce();
    expect((await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=https://evil.example`)).status).toBe(400);
    expect((await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}`)).status).toBe(400);
    expect((await send(kit.env, "GET", `/sign-in/github?challenge=${challenge}&return=web`)).status).toBe(404);
    expect((await send(kit.env, "POST", `/sign-in/google?challenge=${challenge}&return=web`)).status).toBe(405);
  });

  it("answers 503 for a provider whose secret is not set", async () => {
    const bare = makeKit({ DISCORD_CLIENT_SECRET: undefined });
    expect((await send(bare.env, "GET", `/sign-in/discord?challenge=${(await pkce()).challenge}&return=app`)).status).toBe(503);
  });
});

describe("GET /callback/<provider>", () => {
  it("goes back by the return kind: the web app's Saves page, the app's scheme, or a page that says to go back", async () => {
    expect((await browse(kit.env, "google", "g-1", { kind: "web" })).back.headers.get("location")).toBe(`${WEB_ORIGIN}/settings/saves`);
    expect((await browse(kit.env, "google", "g-1", { kind: "app" })).back.headers.get("location")).toBe("middleearthplayer://settings/saves");
    const poll = (await browse(kit.env, "google", "g-1", { kind: "poll" })).back;
    expect(poll.status).toBe(200);
    expect(poll.text).toContain("Go back to Middle-earth Player");
  });

  it("never puts the token, the grant, the code or the label in what it answers", async () => {
    for (const kind of ["web", "app", "poll"]) {
      const flow = await browse(kit.env, "google", "g-1", { kind });
      const seen = `${flow.back.headers.get("location") ?? ""}${flow.back.text}${[...flow.back.headers.values()].join(" ")}`;
      for (const secret of [flow.verifier, flow.challenge, "g-1", "frodo@shire.example", "google-sub-1"]) expect(seen).not.toContain(secret);
      expect(flow.back.headers.get("location")?.includes("?") ?? false).toBe(false);
    }
  });

  it("refuses a state used twice", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=app`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    expect((await send(kit.env, "GET", `/callback/google?state=${state}&code=g-1`)).status).toBe(302);
    expect((await send(kit.env, "GET", `/callback/google?state=${state}&code=g-1`)).status).toBe(400);
  });

  it("refuses a state that was never made, one that expired, and one made for the other provider", async () => {
    expect((await send(kit.env, "GET", "/callback/google?state=made-up&code=g-1")).status).toBe(400);
    expect((await send(kit.env, "GET", "/callback/google?code=g-1")).status).toBe(400);

    vi.useFakeTimers({ toFake: ["Date"] });
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=app`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    expect((await send(kit.env, "GET", `/callback/discord?state=${state}&code=d-1`)).status).toBe(400);

    const late = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=app`);
    const lateState = new URL(late.headers.get("location") ?? "").searchParams.get("state");
    vi.setSystemTime(Date.now() + STATE_MS + 1000);
    expect((await send(kit.env, "GET", `/callback/google?state=${lateState}&code=g-1`)).status).toBe(400);
  });

  it("leaves no grant when the player says no at the provider or the code is refused, and still goes back", async () => {
    const denied = await browse(kit.env, "google", "wrong-code");
    expect(denied.back.status).toBe(302);
    expect((await send(kit.env, "POST", "/session", { json: { verifier: denied.verifier } })).status).toBe(404);

    const { challenge, verifier } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=app`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    const back = await send(kit.env, "GET", `/callback/google?state=${state}&error=access_denied`);
    expect(back.headers.get("location")).toBe("middleearthplayer://settings/saves");
    expect((await send(kit.env, "POST", "/session", { json: { verifier } })).status).toBe(404);
  });

  it("never redirects anywhere the request names: the target is one of three fixed addresses", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web&redirect=https://evil.example&redirect_uri=https://evil.example`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    const back = await send(kit.env, "GET", `/callback/google?state=${state}&code=g-1&return=https://evil.example&redirect=https://evil.example`);
    expect(back.headers.get("location")).toBe(`${WEB_ORIGIN}/settings/saves`);
    expect(new URL(start.headers.get("location") ?? "").searchParams.get("redirect_uri")).toBe("https://account.example/callback/google");
  });

  it("refuses return=web when the web origin is not an https origin", async () => {
    for (const WEB_ORIGIN of ["", "*", "https://web.example/path", "http://web.example"]) {
      const bad = makeKit({ WEB_ORIGIN });
      expect((await send(bad.env, "GET", `/sign-in/google?challenge=${(await pkce()).challenge}&return=web`)).status).toBe(503);
    }
  });
});

describe("POST /session", () => {
  it("trades the verifier for a token, the label and the providers, once", async () => {
    const flow = await browse(kit.env, "google", "g-1");
    const first = await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } });
    expect(first.status).toBe(200);
    expect(first.at("kind")).toBe("session");
    expect(String(first.at("token")).length).toBeGreaterThan(30);
    expect(first.at("label")).toBe("frodo@shire.example");
    expect(first.at("provider")).toBe("google");
    expect(first.at("providers")).toEqual(["google"]);
    expect(first.at("expiresAt")).toBeGreaterThan(Date.now());
    expect((await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } })).status).toBe(404);
  });

  it("needs the verifier whose hash is the challenge: a second app that saw the callback gets nothing", async () => {
    const flow = await browse(kit.env, "google", "g-1");
    const other = await pkce();
    expect((await send(kit.env, "POST", "/session", { json: { verifier: other.verifier } })).status).toBe(404);
    expect((await send(kit.env, "POST", "/session", { json: { verifier: flow.challenge } })).status).toBe(404);
    expect((await send(kit.env, "POST", "/session", { json: { verifier: "short" } })).status).toBe(400);
    expect((await send(kit.env, "POST", "/session", { json: {} })).status).toBe(400);
    // The wrong tries spent nothing: the right verifier still works.
    expect((await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } })).status).toBe(200);
  });

  it("answers 404 not_ready until the callback has run, so a desktop app can poll", async () => {
    const { challenge, verifier } = await pkce();
    expect((await send(kit.env, "POST", "/session", { json: { verifier } })).at("error")).toBe("not_ready");
    const start = await send(kit.env, "GET", `/sign-in/discord?challenge=${challenge}&return=poll`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    expect((await send(kit.env, "POST", "/session", { json: { verifier } })).status).toBe(404);
    await send(kit.env, "GET", `/callback/discord?state=${state}&code=d-1`);
    const done = await send(kit.env, "POST", "/session", { json: { verifier } });
    expect(done.status).toBe(200);
    expect(done.at("label")).toBe("Frodo");
    expect(done.at("providers")).toEqual(["discord"]);
  });

  it("lets a grant expire", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const flow = await browse(kit.env, "google", "g-1");
    vi.setSystemTime(Date.now() + GRANT_MS + 1000);
    expect((await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } })).status).toBe(404);
  });

  it("finds the account of an identity at the second sign-in and makes one only the first time", async () => {
    const first = await browse(kit.env, "google", "g-1");
    const one = await send(kit.env, "POST", "/session", { json: { verifier: first.verifier } });
    const second = await browse(kit.env, "google", "g-1");
    const two = await send(kit.env, "POST", "/session", { json: { verifier: second.verifier } });
    expect(kit.db.rows("SELECT id FROM accounts")).toHaveLength(1);
    expect(kit.db.rows("SELECT * FROM identities")).toEqual([{ provider: "google", provider_id: "google-sub-1", account_id: kit.db.rows<{ id: string }>("SELECT id FROM accounts")[0]?.id }]);
    expect(one.at("token")).not.toBe(two.at("token"));
    expect(kit.db.rows("SELECT * FROM sessions")).toHaveLength(2);
  });
});

describe("what is stored", () => {
  it("holds no email, no name, no token and no verifier in any row, in a grant either", async () => {
    const flow = await browse(kit.env, "google", "g-1");
    const duringGrant = kit.db.dump();
    const session = await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } });
    const discord = await browse(kit.env, "discord", "d-1");
    const discordGrant = kit.db.dump();
    await send(kit.env, "POST", "/session", { json: { verifier: discord.verifier } });
    for (const dump of [duringGrant, discordGrant, kit.db.dump()]) {
      for (const text of ["frodo@shire.example", "shire", "Frodo", "frodo-login", flow.verifier, discord.verifier, String(session.at("token"))]) expect(dump).not.toContain(text);
    }
    // What is stored of an identity is the provider and its id.
    expect(kit.db.dump()).toContain("google-sub-1");
    expect(kit.db.dump()).toContain("discord-id-1");
    const sessions = kit.db.rows<{ token_hash: string }>("SELECT token_hash FROM sessions");
    expect(sessions[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("GET /session and DELETE /session", () => {
  it("says who is signed in, and signing out ends the token", async () => {
    const flow = await browse(kit.env, "google", "g-1");
    const token = String((await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } })).at("token"));
    expect((await send(kit.env, "GET", "/session", { token })).at("providers")).toEqual(["google"]);
    expect((await send(kit.env, "DELETE", "/session", { token })).status).toBe(204);
    expect((await send(kit.env, "GET", "/session", { token })).status).toBe(401);
    expect((await send(kit.env, "DELETE", "/session", { token })).status).toBe(401);
    expect(kit.db.rows("SELECT * FROM accounts")).toHaveLength(1);
  });

  it("refuses a missing, malformed or unknown token, and an expired session", async () => {
    expect((await send(kit.env, "GET", "/session")).status).toBe(401);
    expect((await send(kit.env, "GET", "/session", { headers: { authorization: "Basic abc" } })).status).toBe(401);
    expect((await send(kit.env, "GET", "/session", { token: "x".repeat(43) })).status).toBe(401);
    vi.useFakeTimers({ toFake: ["Date"] });
    const flow = await browse(kit.env, "google", "g-1");
    const token = String((await send(kit.env, "POST", "/session", { json: { verifier: flow.verifier } })).at("token"));
    vi.setSystemTime(Date.now() + 91 * 24 * 3600 * 1000);
    expect((await send(kit.env, "GET", "/session", { token })).status).toBe(401);
  });
});
