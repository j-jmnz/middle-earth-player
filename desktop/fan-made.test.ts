// The desktop's fan-made store (desktop/fan-made.ts) in a temporary folder, with a fake fetch: a good picture is kept, and each failure (offline, a 404, a bad hash, a body that is no picture, a server error, a full disk,
// a redirect) leaves no file and no part file. The app:// path of a kept picture is `/fan-made/<sha256>` and nothing else.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFanMadeStore, failureOf, fanMadeHash, mediaTypeOf, MAX_BYTES, type FetchLike } from "./fan-made.ts";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const hashOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const answer = (status: number, body: Uint8Array = new Uint8Array()): ReturnType<FetchLike> => Promise.resolve({ status, arrayBuffer: () => Promise.resolve(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer) });

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "fan-made-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("the desktop's fan-made store", () => {
  it("keeps a picture that matches its hash and asks only its address", async () => {
    const asked: string[] = [];
    const store = createFanMadeStore(path.join(dir, "fan-made"), (url, init) => {
      asked.push(`${init.method} ${init.redirect} ${url}`);
      return answer(200, PNG_BYTES);
    });
    const sha = hashOf(PNG_BYTES);
    expect(await store.fetch(sha)).toBeNull();
    expect(asked).toEqual([`GET error https://ringsplayer.app/fan-made/${sha}`]);
    expect(await store.held()).toEqual({ [sha]: PNG_BYTES.length });
    expect(await store.fileOf(sha)).toBe(path.join(dir, "fan-made", sha));
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([sha]);
  });

  const failing: [string, FetchLike, string][] = [
    ["offline", () => Promise.reject(new Error("net::ERR_INTERNET_DISCONNECTED")), "offline"],
    ["a redirect, which fetch rejects", () => Promise.reject(new Error("net::ERR_FAILED")), "offline"],
    ["a 404", () => answer(404), "missing"],
    ["a 410", () => answer(410), "missing"],
    ["a 500", () => answer(500), "failed"],
    ["a body that is not the hash's", () => answer(200, new Uint8Array([...PNG_BYTES, 9])), "damaged"],
    ["a body that is no picture", () => answer(200, new Uint8Array([1, 2, 3])), "damaged"],
    ["an empty body", () => answer(200), "damaged"],
  ];
  it.each(failing)("keeps nothing for %s", async (_name, doFetch, failure) => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), doFetch);
    expect(await store.fetch(hashOf(PNG_BYTES))).toBe(failure);
    expect(await store.held()).toEqual({});
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([]);
  });

  it("refuses a body past the size limit and a request for anything but a hash", async () => {
    const big = new Uint8Array(MAX_BYTES + 1);
    big.set(PNG_BYTES);
    const doFetch = vi.fn<FetchLike>(() => answer(200, big));
    const store = createFanMadeStore(path.join(dir, "fan-made"), doFetch);
    expect(await store.fetch(hashOf(big))).toBe("damaged");
    expect(await store.fetch("../../etc/passwd")).toBe("failed");
    expect(await store.fetch("A".repeat(64))).toBe("failed");
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it("says no room for a full disk and failed for any other write error", async () => {
    expect(failureOf(Object.assign(new Error("full"), { code: "ENOSPC" }))).toBe("no-room");
    expect(failureOf(Object.assign(new Error("quota"), { code: "EDQUOT" }))).toBe("no-room");
    expect(failureOf(new Error("EACCES"))).toBe("failed");
    // A file where the folder should be makes every write fail.
    writeFileSync(path.join(dir, "fan-made"), "x");
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(200, PNG_BYTES));
    expect(await store.fetch(hashOf(PNG_BYTES))).toBe("failed");
  });

  it("deletes a part file and any stray entry when the folder is read, and keeps whole files", async () => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(404));
    const sha = hashOf(PNG_BYTES);
    expect(await store.held()).toEqual({});
    writeFileSync(path.join(dir, "fan-made", sha), PNG_BYTES);
    writeFileSync(path.join(dir, "fan-made", `${"b".repeat(64)}.part`), "half");
    writeFileSync(path.join(dir, "fan-made", "notes.txt"), "x");
    expect(await store.held()).toEqual({ [sha]: PNG_BYTES.length });
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([sha]);
  });

  it("removes a file and says no path for one that is gone", async () => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(200, PNG_BYTES));
    const sha = hashOf(PNG_BYTES);
    await store.fetch(sha);
    await store.remove(sha);
    await store.remove("../escape");
    expect(existsSync(path.join(dir, "fan-made", sha))).toBe(false);
    expect(await store.fileOf(sha)).toBeNull();
  });

  it("reads the free bytes of the disk", async () => {
    const free = await createFanMadeStore(path.join(dir, "fan-made"), () => answer(404)).free();
    expect(free === null || free > 0).toBe(true);
  });
});

describe("the app:// path of a picture", () => {
  it("is /fan-made/<sha256> and nothing else", () => {
    const sha = "c".repeat(64);
    expect(fanMadeHash(`/fan-made/${sha}`)).toBe(sha);
    for (const bad of ["/fan-made/", "/fan-made/x", `/fan-made/${sha}/x`, `/fan-made/${sha.toUpperCase()}`, `/other/${sha}`, `/fan-made/../${sha}`, ""]) expect(fanMadeHash(bad), bad).toBeNull();
  });

  it("sniffs the type of a PNG and a JPEG", () => {
    expect(mediaTypeOf(PNG_BYTES)).toBe("image/png");
    expect(mediaTypeOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(mediaTypeOf(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});
