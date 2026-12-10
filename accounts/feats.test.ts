// The account's copy of the feats: `POST /feats` keeps the union with the earlier date, checks every row, is limited, and goes with the account.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FEAT_EPOCH, MAX_FEAT_ROWS, RATES } from "./limits.ts";
import { listFeats, lastUpload } from "./store-feats.ts";
import { backup, makeKit, send, signIn, stubProviders, upload, type Kit } from "./test-kit.ts";

let kit: Kit;
let token: string;

beforeEach(async () => {
  kit = makeKit();
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
  });
  token = (await signIn(kit.env, "google", "g-1")).token;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const A = "the-road-goes-ever-on";
const B = "a-light-in-dark-places";
const DAY = Date.now() - 86_400_000;
const post = (rows: unknown, as = token) => send(kit.env, "POST", "/feats", { token: as, json: { feats: rows } });
const ids = (reply: { at(path: string): unknown }): string[] => (reply.at("feats") as { id: string }[]).map((row) => row.id).sort();

describe("POST /feats", () => {
  it("answers an empty list for an account that holds none", async () => {
    const reply = await post([]);
    expect(reply.status).toBe(200);
    expect(reply.json).toEqual({ feats: [] });
  });

  it("keeps the union of two devices' rows and answers it to both", async () => {
    expect(ids(await post([{ id: A, earnedAt: DAY }]))).toEqual([A]);
    const second = await post([{ id: B, earnedAt: DAY + 1000 }]);
    expect(ids(second)).toEqual([A, B].sort());
    expect(ids(await post([]))).toEqual([A, B].sort());
  });

  it("keeps the earlier date whichever device sends it first, and never moves a date later", async () => {
    await post([{ id: A, earnedAt: DAY + 5000 }]);
    await post([{ id: A, earnedAt: DAY }]);
    await post([{ id: A, earnedAt: DAY + 9000 }]);
    const rows = (await post([])).at("feats") as { id: string; earnedAt: number }[];
    expect(rows).toEqual([{ id: A, earnedAt: DAY }]);
  });

  it("takes the earlier date of a feat sent twice in one request", async () => {
    const rows = (await post([{ id: A, earnedAt: DAY + 1 }, { id: A, earnedAt: DAY }])).at("feats") as { earnedAt: number }[];
    expect(rows.map((row) => row.earnedAt)).toEqual([DAY]);
  });

  it("leaves out an id it does not know, and stores no other text", async () => {
    const reply = await post([{ id: A, earnedAt: DAY }, { id: "<script>alert(1)</script>", earnedAt: DAY }, { id: "printed:x@y", earnedAt: DAY }, { id: "a-feat-of-a-newer-app", earnedAt: DAY }]);
    expect(ids(reply)).toEqual([A]);
    expect(kit.db.dump()).not.toContain("script");
    expect(kit.db.rows("SELECT * FROM feats")).toHaveLength(1);
  });

  it("moves a date into the range it accepts", async () => {
    const rows = (await post([{ id: A, earnedAt: 0 }, { id: B, earnedAt: Date.now() + 10 * 86_400_000 }])).at("feats") as { id: string; earnedAt: number }[];
    expect(rows.find((row) => row.id === A)?.earnedAt).toBe(FEAT_EPOCH);
    const later = rows.find((row) => row.id === B)?.earnedAt ?? 0;
    expect(later).toBeLessThanOrEqual(Date.now());
    expect(later).toBeGreaterThan(Date.now() - 60_000);
  });

  it("refuses a body that is not the shape, with more rows than a request may hold, or a date that is not a time", async () => {
    for (const bad of [null, "x", {}, [{ id: A }], [{ id: 3, earnedAt: DAY }], [{ id: A, earnedAt: "1" }], [{ id: A, earnedAt: 1.5 }], [{ id: A, earnedAt: -1 }], [null], [[A, DAY]]]) {
      expect((await post(bad)).status, JSON.stringify(bad)).toBe(400);
    }
    const many = Array.from({ length: MAX_FEAT_ROWS + 1 }, () => ({ id: A, earnedAt: DAY }));
    expect((await post(many)).status).toBe(400);
    expect((await send(kit.env, "POST", "/feats", { token })).status).toBe(400);
    const big = await send(kit.env, "POST", "/feats", { token, json: { feats: [{ id: A, earnedAt: DAY }], pad: "x".repeat(70_000) } });
    expect(big.status).toBe(400);
    expect(kit.db.rows("SELECT * FROM feats")).toHaveLength(0);
  });

  it("needs a session and allows no other method", async () => {
    expect((await send(kit.env, "POST", "/feats", { json: { feats: [] } })).status).toBe(401);
    expect((await send(kit.env, "POST", "/feats", { token: "x".repeat(43), json: { feats: [] } })).status).toBe(401);
    for (const method of ["GET", "PUT", "DELETE"]) expect((await send(kit.env, method, "/feats", { token })).status).toBe(405);
  });

  it("limits the requests of an account in a window", async () => {
    for (let at = 0; at < RATES.feats.max; at += 1) expect((await post([])).status).toBe(200);
    const over = await post([{ id: A, earnedAt: DAY }]);
    expect(over.status).toBe(429);
    expect(Number(over.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(kit.db.rows("SELECT * FROM feats")).toHaveLength(0);
  });

  it("keeps each account's rows apart", async () => {
    const sam = (await signIn(kit.env, "google", "g-2")).token;
    await post([{ id: A, earnedAt: DAY }]);
    expect(ids(await post([{ id: B, earnedAt: DAY }], sam))).toEqual([B]);
    expect(ids(await post([]))).toEqual([A]);
  });

  it("is not changed by an upload or a download of the save, and a save upload deletes no row", async () => {
    await post([{ id: A, earnedAt: DAY }]);
    await upload(kit.env, token, backup("one"));
    await send(kit.env, "GET", "/save/file", { token });
    expect(ids(await post([]))).toEqual([A]);
  });

  it("is deleted with the account and with nothing else", async () => {
    const sam = (await signIn(kit.env, "google", "g-2")).token;
    await post([{ id: A, earnedAt: DAY }]);
    await post([{ id: B, earnedAt: DAY }], sam);
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(kit.db.rows<{ feat_id: string }>("SELECT feat_id FROM feats").map((row) => row.feat_id)).toEqual([B]);
    expect(kit.db.rows("SELECT * FROM feat_syncs")).toHaveLength(1);
  });

  it("answers 401 for an account deleted while the request ran, and stores no row", async () => {
    const accountId = kit.db.rows<{ account_id: string }>("SELECT account_id FROM sessions")[0]?.account_id ?? "";
    const { mergeFeats } = await import("./store-feats.ts");
    kit.db.sqlite.exec("PRAGMA foreign_keys = ON");
    kit.db.sqlite.prepare("DELETE FROM sessions").run();
    kit.db.sqlite.prepare("DELETE FROM identities").run();
    kit.db.sqlite.prepare("DELETE FROM accounts").run();
    expect(await mergeFeats(kit.db, accountId, [{ id: A, earnedAt: DAY }], Date.now())).toBe(false);
    expect(kit.db.rows("SELECT * FROM feats")).toHaveLength(0);
  });
});

describe("what the Discord post and /feats read", () => {
  it("lists an account's feats with their dates and gives the time of the last upload", async () => {
    const accountId = kit.db.rows<{ account_id: string }>("SELECT account_id FROM sessions")[0]?.account_id ?? "";
    expect(await lastUpload(kit.db, accountId)).toBeNull();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now()));
    const first = Date.now();
    await post([{ id: B, earnedAt: DAY + 10 }, { id: A, earnedAt: DAY }]);
    expect(await listFeats(kit.db, accountId)).toEqual([{ id: A, earnedAt: DAY }, { id: B, earnedAt: DAY + 10 }]);
    expect(await lastUpload(kit.db, accountId)).toBe(first);
    vi.setSystemTime(first + 5000);
    await upload(kit.env, token, backup("one"));
    expect(await lastUpload(kit.db, accountId)).toBe(first + 5000);
    vi.setSystemTime(first + 9000);
    await post([]);
    expect(await lastUpload(kit.db, accountId)).toBe(first + 9000);
  });
});
