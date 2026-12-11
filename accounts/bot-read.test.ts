// `POST /bot/feats`: what the bot's /feats command reads (routes-bot.ts). Only the holder of the shared key may call it, and it answers for the Discord id it is given and no other.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATES } from "./limits.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

const KEY = "a-long-shared-key-for-the-bot-read-not-a-real-one";
const FINGER = "1000000000000000001";
const OTHER = "1000000000000000002";
const A = "the-road-goes-ever-on";
const P = "ered-mithrin.see-no-evil";
const DAY = Date.now() - 86_400_000;

let kit: Kit;
let frodo: string;

beforeEach(async () => {
  kit = makeKit({ FEATS_READ_KEY: KEY });
  stubProviders({
    "d-1": { provider: "discord", id: FINGER, label: "frodo" },
    "d-2": { provider: "discord", id: OTHER, label: "sam" },
    "g-1": { provider: "google", id: "google-sub-1", label: "pippin@shire.example" },
  });
  frodo = (await signIn(kit.env, "discord", "d-1")).token;
  await send(kit.env, "POST", "/feats", { token: frodo, json: { feats: [{ id: A, earnedAt: DAY }], printed: [{ id: P, tickedAt: DAY + 5 }] } });
});

afterEach(() => vi.unstubAllGlobals());

const read = (discordId: unknown, key: string | null = KEY) => send(kit.env, "POST", "/bot/feats", { json: { discordId }, headers: key === null ? {} : { authorization: `Bearer ${key}` } });

describe("POST /bot/feats", () => {
  it("answers the feats, the printed achievements and the last upload of the account linked to a Discord id", async () => {
    const reply = await read(FINGER);
    expect(reply.status).toBe(200);
    expect(reply.at("linked")).toBe(true);
    expect(reply.at("feats")).toEqual([{ id: A, earnedAt: DAY }]);
    expect(reply.at("printed")).toEqual([{ id: P, tickedAt: DAY + 5 }]);
    expect(typeof reply.at("lastUpload")).toBe("number");
  });

  it("says a Discord id with no account is not linked, and gives the feats of no other account", async () => {
    expect((await read("1000000000000000999")).json).toEqual({ linked: false });
    await signIn(kit.env, "discord", "d-2");
    expect((await read(OTHER)).json).toEqual({ linked: true, feats: [], printed: [], lastUpload: null });
  });

  it("does not find an account by a Google id or an account id", async () => {
    await signIn(kit.env, "google", "g-1");
    expect((await read("google-sub-1")).status).toBe(400);
    const accountId = kit.db.rows<{ id: string }>("SELECT id FROM accounts")[0]?.id ?? "";
    expect((await read(accountId)).status).toBe(400);
  });

  it("refuses a missing or wrong key before it reads anything, and answers 503 while no key is set", async () => {
    expect((await read(FINGER, null)).status).toBe(401);
    expect((await read(FINGER, "wrong")).status).toBe(401);
    expect((await read(FINGER, `${KEY}x`)).status).toBe(401);
    // A member's own session token is not the key.
    expect((await read(FINGER, frodo)).status).toBe(401);
    const bare = makeKit();
    expect((await send(bare.env, "POST", "/bot/feats", { json: { discordId: FINGER }, headers: { authorization: `Bearer ${KEY}` } })).status).toBe(503);
  });

  it("refuses a body that is not a Discord id and any other method", async () => {
    for (const bad of [undefined, 5, "", "abc", "12", "1".repeat(40), { x: 1 }]) expect((await read(bad)).status, JSON.stringify(bad)).toBe(400);
    for (const method of ["GET", "PUT", "DELETE"]) expect((await send(kit.env, method, "/bot/feats", { headers: { authorization: `Bearer ${KEY}` } })).status).toBe(405);
  });

  it("refuses a browser page of another origin", async () => {
    const reply = await send(kit.env, "POST", "/bot/feats", { json: { discordId: FINGER }, headers: { authorization: `Bearer ${KEY}`, origin: "https://evil.example" } });
    expect(reply.status).toBe(403);
  });
});

describe("POST /bot/feats for a public copy", () => {
  it("counts each `share` read against the account's own rate and answers `limited` over it, with no data", async () => {
    const share = () => send(kit.env, "POST", "/bot/feats", { json: { discordId: FINGER, share: true }, headers: { authorization: `Bearer ${KEY}` } });
    for (let at = 0; at < RATES.share.max; at += 1) expect((await share()).at("feats")).toBeDefined();
    const over = await share();
    expect(over.at("linked")).toBe(true);
    expect(over.at("feats")).toBeUndefined();
    expect(Number(over.at("limited.retryAfter"))).toBeGreaterThan(0);
    // A plain read is not counted, and another account has its own count.
    expect((await read(FINGER)).at("feats")).toBeDefined();
    await signIn(kit.env, "discord", "d-2");
    expect((await send(kit.env, "POST", "/bot/feats", { json: { discordId: OTHER, share: true }, headers: { authorization: `Bearer ${KEY}` } })).at("feats")).toBeDefined();
  });
});
