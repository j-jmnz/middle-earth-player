// The online save: the facts, the revision check, the limits, the safety copy and the files.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_SAVE_BYTES, RATES, SAFETY_COPY_MS } from "./limits.ts";
import { readCapped } from "./http.ts";
import { backup, HOST, makeKit, send, signIn, stubProviders, upload, type Kit } from "./test-kit.ts";

let kit: Kit;
let token: string;

beforeEach(async () => {
  kit = makeKit();
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" } });
  token = (await signIn(kit.env, "google", "g-1")).token;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

describe("GET /save", () => {
  it("says there is none, then answers the facts of the save", async () => {
    expect((await send(kit.env, "GET", "/save", { token })).json).toEqual({ save: null });
    const put = await upload(kit.env, token, backup("one"), { changedAt: "1700000000000", client: "phone", appVersion: "2.0.1" });
    expect(put.status).toBe(200);
    const facts = await send(kit.env, "GET", "/save", { token });
    expect(facts.at("save.changedAt")).toBe(1700000000000);
    expect(facts.at("save.size")).toBe(backup("one").length);
    expect(facts.at("save.client")).toBe("phone");
    expect(facts.at("save.appVersion")).toBe("2.0.1");
    expect(String(facts.at("save.revision")).length).toBeGreaterThan(10);
    expect(facts.at("save.previous")).toBeNull();
  });

  it("needs a session", async () => {
    expect((await send(kit.env, "GET", "/save")).status).toBe(401);
    expect((await upload(kit.env, "x".repeat(43), backup())).status).toBe(401);
    expect((await send(kit.env, "GET", "/save/file")).status).toBe(401);
    expect((await send(kit.env, "GET", "/save/previous")).status).toBe(401);
  });
});

describe("PUT /save", () => {
  it("stores the file under the account's id and answers GET /save/file with it", async () => {
    const put = await upload(kit.env, token, backup("first"));
    const revision = String(put.at("save.revision"));
    const [key] = [...kit.bucket.files.keys()];
    expect(key).toMatch(new RegExp(`^[A-Za-z0-9_-]+/${revision}$`));
    const file = await send(kit.env, "GET", "/save/file", { token });
    expect(file.status).toBe(200);
    expect(text(file.bytes)).toBe(text(backup("first")));
    expect(file.headers.get("x-revision")).toBe(revision);
    expect(file.headers.get("content-type")).toBe("application/octet-stream");
    expect(file.headers.get("x-client")).toBe("web");
  });

  it("refuses with 409 and the current facts when the online save is at another revision, and the file is not stored", async () => {
    const first = await upload(kit.env, token, backup("first"));
    const stale = await upload(kit.env, token, backup("second"), { base: "an-older-revision" });
    expect(stale.status).toBe(409);
    expect(stale.at("error")).toBe("conflict");
    expect(stale.at("save.revision")).toBe(first.at("save.revision"));
    const never = await upload(kit.env, token, backup("third"), { base: "none" });
    expect(never.status).toBe(409);
    expect(kit.bucket.files.size).toBe(1);
    expect(text((await send(kit.env, "GET", "/save/file", { token })).bytes)).toBe(text(backup("first")));
  });

  it("takes the upload that names the current revision, and the replaced file becomes the safety copy", async () => {
    const first = await upload(kit.env, token, backup("first"), { changedAt: "1000", client: "web" });
    const second = await upload(kit.env, token, backup("second"), { base: String(first.at("save.revision")), changedAt: "2000", client: "desktop" });
    expect(second.status).toBe(200);
    expect(second.at("save.previous.changedAt")).toBe(1000);
    expect(second.at("save.previous.client")).toBe("web");
    const previous = await send(kit.env, "GET", "/save/previous", { token });
    expect(text(previous.bytes)).toBe(text(backup("first")));
    expect(previous.headers.get("x-changed-at")).toBe("1000");
    expect(text((await send(kit.env, "GET", "/save/file", { token })).bytes)).toBe(text(backup("second")));
  });

  it("replaces online changes the player was asked about only while the revision the question showed is still online", async () => {
    const shown = await upload(kit.env, token, backup("online"));
    // The online save changed after the question was shown: the answer names the old revision, so it uploads nothing.
    await upload(kit.env, token, backup("changed again"), { base: String(shown.at("save.revision")) });
    const stale = await upload(kit.env, token, backup("mine"), { base: String(shown.at("save.revision")) });
    expect(stale.status).toBe(409);
    expect(text((await send(kit.env, "GET", "/save/file", { token })).bytes)).toBe(text(backup("changed again")));
    // `replace` is not a query the route reads: an upload naming another revision is refused whatever it adds.
    expect((await upload(kit.env, token, backup("mine"), { base: "none", replace: "1" })).status).toBe(409);
    const current = await send(kit.env, "GET", "/save", { token });
    const replaced = await upload(kit.env, token, backup("mine"), { base: String(current.at("save.revision")) });
    expect(replaced.status).toBe(200);
    expect(text((await send(kit.env, "GET", "/save/previous", { token })).bytes)).toBe(text(backup("changed again")));
  });

  it("clamps a time of change ahead of the server's clock to the server's now, so a fast clock can upload", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const ahead = await upload(kit.env, token, backup("fast clock"), { changedAt: String(Date.now() + 10 * 24 * 3600 * 1000) });
    expect(ahead.status).toBe(200);
    expect(ahead.at("save.changedAt")).toBe(Date.now());
  });

  it("keeps one safety copy: a third upload drops the file two replacements back", async () => {
    let revision = String((await upload(kit.env, token, backup("a"))).at("save.revision"));
    revision = String((await upload(kit.env, token, backup("b"), { base: revision })).at("save.revision"));
    await upload(kit.env, token, backup("c"), { base: revision });
    expect([...kit.bucket.files.values()].map(text).sort()).toEqual([text(backup("b")), text(backup("c"))]);
    expect(text((await send(kit.env, "GET", "/save/previous", { token })).bytes)).toBe(text(backup("b")));
  });

  it("answers no safety copy after its time, and the next upload and the daily run delete the file", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const first = await upload(kit.env, token, backup("a"), { changedAt: String(Date.now()) });
    await upload(kit.env, token, backup("b"), { base: String(first.at("save.revision")), changedAt: String(Date.now()) });
    expect((await send(kit.env, "GET", "/save/previous", { token })).status).toBe(200);
    vi.setSystemTime(Date.now() + SAFETY_COPY_MS + 1000);
    expect((await send(kit.env, "GET", "/save/previous", { token })).status).toBe(404);
    expect((await send(kit.env, "GET", "/save", { token })).at("save.previous")).toBeNull();
    expect(kit.bucket.files.size).toBe(2);
    const worker = (await import("./worker.ts")).default;
    await worker.scheduled(null, kit.env, { waitUntil: (promise) => void promise });
    expect(kit.bucket.files.size).toBe(1);
  });

  it("refuses a file that is not a backup, an empty body, a file over the size limit and a body that declares one", async () => {
    const notSqlite = await upload(kit.env, token, new TextEncoder().encode("PK\u0003\u0004 a zip, not a database"));
    expect(notSqlite.status).toBe(422);
    expect(notSqlite.at("error")).toBe("not_a_backup");
    expect((await upload(kit.env, token, new Uint8Array(0))).status).toBe(422);
    const big = new Uint8Array(MAX_SAVE_BYTES + 1);
    big.set(backup(""));
    const tooBig = await upload(kit.env, token, big);
    expect(tooBig.status).toBe(413);
    const declared = await send(kit.env, "PUT", "/save?base=none&changedAt=1&client=web&appVersion=1", { token, body: backup(), headers: { "content-length": String(MAX_SAVE_BYTES + 5) } });
    expect(declared.status).toBe(413);
    expect(kit.bucket.files.size).toBe(0);
    const atLimit = new Uint8Array(MAX_SAVE_BYTES);
    atLimit.set(backup(""));
    expect((await upload(kit.env, token, atLimit)).status).toBe(200);
  });

  it("refuses a query that is missing or wrong", async () => {
    const wrong: Record<string, string>[] = [{ base: "" }, { changedAt: "soon" }, { changedAt: "-5" }, { client: "<script>" }, { appVersion: "" }, { client: "x".repeat(40) }];
    for (const query of wrong) {
      expect((await upload(kit.env, token, backup(), query)).status, JSON.stringify(query)).toBe(400);
    }
    expect((await send(kit.env, "PUT", "/save", { token, body: backup() })).status).toBe(400);
  });

  it("needs a content-length, and reads a body that lies about its length only up to the limit", async () => {
    const query = "/save?base=none&changedAt=1&client=web&appVersion=1";
    const noLength = await send(kit.env, "PUT", query, { token, body: backup(), headers: { "content-length": "" } });
    expect(noLength.status).toBe(411);
    const reader = new Request(`${HOST}/x`, { method: "POST", body: new Uint8Array(100) });
    expect(await readCapped(reader, 50)).toBeNull();
    expect((await readCapped(new Request(`${HOST}/x`, { method: "POST", body: new Uint8Array(40) }), 50))?.byteLength).toBe(40);
    // A declared length over the cap is refused before the body is read.
    let touched = false;
    const lying = new Request(`${HOST}/x`, { method: "POST", body: new Uint8Array(10), headers: { "content-length": "9999" } });
    Object.defineProperty(lying, "body", { get: () => ((touched = true), null) });
    expect(await readCapped(lying, 50)).toBeNull();
    expect(touched).toBe(false);
  });

  it("does not hold the declared length before the bytes arrive, and still reads a large body whole", async () => {
    const MiB = 1024 * 1024;
    const short = new Request(`${HOST}/x`, { method: "PUT", body: new Uint8Array(16), headers: { "content-length": String(32 * MiB) }, duplex: "half" } as RequestInit);
    const out = await readCapped(short, 32 * MiB);
    expect(out?.byteLength).toBe(16);
    expect(out?.buffer.byteLength).toBeLessThanOrEqual(MiB);
    const big = new Uint8Array(3 * MiB + 5).map((_, i) => i % 251);
    const whole = await readCapped(new Request(`${HOST}/x`, { method: "PUT", body: big, duplex: "half" } as RequestInit), 8 * MiB);
    expect(whole?.byteLength).toBe(big.byteLength);
    expect(whole?.[3 * MiB + 4]).toBe(big[3 * MiB + 4]);
  });

  it("limits the uploads of an account in a window, and counts no address", async () => {
    let revision = "none";
    for (let at = 0; at < RATES.upload.max; at += 1) {
      const put = await upload(kit.env, token, backup(String(at)), { base: revision });
      expect(put.status).toBe(200);
      revision = String(put.at("save.revision"));
    }
    const over = await upload(kit.env, token, backup("over"), { base: revision });
    expect(over.status).toBe(429);
    expect(Number(over.headers.get("retry-after"))).toBeGreaterThan(0);
    const keys = kit.db.rows<{ key: string }>("SELECT key FROM rates").map((row) => row.key);
    expect(keys.every((key) => /^[A-Za-z0-9_-]+:(upload|download|feats|link|join)$/.test(key))).toBe(true);
  });
});

describe("the files of another account", () => {
  it("are never reachable with this account's token", async () => {
    stubProviders({ "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" } });
    const sam = (await signIn(kit.env, "google", "g-2")).token;
    await upload(kit.env, token, backup("frodo's"));
    expect((await send(kit.env, "GET", "/save", { token: sam })).json).toEqual({ save: null });
    expect((await send(kit.env, "GET", "/save/file", { token: sam })).status).toBe(404);
    expect((await upload(kit.env, sam, backup("sam's"))).status).toBe(200);
    expect(text((await send(kit.env, "GET", "/save/file", { token })).bytes)).toBe(text(backup("frodo's")));
  });
});
