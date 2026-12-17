import { describe, expect, it } from "vitest";

import { answer, DIRECTIVE_KEY, DIRECTIVE_SIGNATURE_KEY, manifestKey, signatureKey, type Ask, type Store } from "./answer.ts";

const enc = new TextEncoder();
const dec = new TextDecoder();
const HASH = "c".repeat(64);

function store(entries: Record<string, string>): Store & { reads: string[] } {
  const reads: string[] = [];
  return { reads, get: async (key) => (reads.push(key), key in entries ? { body: enc.encode(entries[key] as string), type: null } : null) };
}

const ask = (path: string, headers: Record<string, string> = {}, method = "GET"): Ask => ({ method, path, header: (name) => headers[name] ?? null });
const phone = (headers: Record<string, string> = {}): Ask => ask("/manifest", { "expo-platform": "ios", "expo-runtime-version": "abc123", ...headers });
const MANIFEST = JSON.stringify({ id: "update-2", runtimeVersion: "abc123" });
const full = {
  [manifestKey("abc123", "ios")]: MANIFEST,
  [signatureKey("abc123", "ios")]: "SIGNED\n",
  [DIRECTIVE_KEY]: '{"type":"noUpdateAvailable"}',
  [DIRECTIVE_SIGNATURE_KEY]: "DIRSIG",
};

describe("the phone's manifest", () => {
  it("sends the manifest for the runtime and platform, in the protocol's multipart, with its signature when asked", async () => {
    const result = await answer(phone({ "expo-expect-signature": 'sig, keyid="main"', "expo-current-update-id": "update-1" }), store(full), "B");
    expect(result.status).toBe(200);
    expect(result.headers).toMatchObject({ "content-type": "multipart/mixed; boundary=B", "expo-protocol-version": "1", "expo-sfv-version": "0", "cache-control": "private, max-age=0" });
    const body = dec.decode(result.body as Uint8Array);
    expect(body).toContain('name="manifest"');
    expect(body).toContain(`expo-signature: sig="SIGNED", keyid="main"`);
    expect(body).toContain(MANIFEST);
    expect(body.endsWith("--B--\r\n")).toBe(true);
  });

  it("sends no signature to a client that did not ask for one", async () => {
    const body = dec.decode((await answer(phone(), store(full), "B")).body as Uint8Array);
    expect(body).not.toContain("expo-signature");
  });

  it("says there is no update when the client runs the newest, with the signed directive", async () => {
    const result = await answer(phone({ "expo-current-update-id": "update-2", "expo-expect-signature": "x" }), store(full), "B");
    const body = dec.decode(result.body as Uint8Array);
    expect(body).toContain('name="directive"');
    expect(body).toContain("noUpdateAvailable");
    expect(body).toContain('expo-signature: sig="DIRSIG", keyid="main"');
  });

  it("says there is no update for a runtime with no manifest, and answers 204 when it holds no directive either", async () => {
    const none = await answer(phone({ "expo-runtime-version": "other" }), store(full), "B");
    expect(dec.decode(none.body as Uint8Array)).toContain("noUpdateAvailable");
    expect((await answer(phone({ "expo-runtime-version": "other" }), store({}), "B")).status).toBe(204);
  });

  it("refuses to send an unsigned manifest to a client that expects a signature", async () => {
    const result = await answer(phone({ "expo-expect-signature": "x" }), store({ [manifestKey("abc123", "ios")]: MANIFEST }), "B");
    expect(result.status).toBe(500);
  });

  it("refuses a platform or a runtime it does not know, and reads nothing for it", async () => {
    const s = store(full);
    expect((await answer(phone({ "expo-platform": "web" }), s, "B")).status).toBe(400);
    expect((await answer(phone({ "expo-runtime-version": "../../desktop/latest" }), s, "B")).status).toBe(400);
    expect((await answer(ask("/manifest"), s, "B")).status).toBe(400);
    expect(s.reads).toEqual([]);
  });
});

describe("the files", () => {
  const files = { [`phone/assets/${HASH}`]: "asset", [`desktop/files/${HASH}`]: "desk", "desktop/latest.json": "{}", "desktop/latest.sig": "sig" };

  it("answers a phone asset and a desktop file by hash, cached for good, and the desktop manifest never cached", async () => {
    const asset = await answer(ask(`/assets/${HASH}`), store(files), "B");
    expect(dec.decode(asset.body as Uint8Array)).toBe("asset");
    expect(asset.headers["cache-control"]).toContain("immutable");
    expect(dec.decode((await answer(ask(`/desktop/files/${HASH}`), store(files), "B")).body as Uint8Array)).toBe("desk");
    const latest = await answer(ask("/desktop/latest.json"), store(files), "B");
    expect(latest.headers).toMatchObject({ "cache-control": "private, max-age=0", "content-type": "application/json; charset=utf-8" });
    expect(dec.decode((await answer(ask("/desktop/latest.sig"), store(files), "B")).body as Uint8Array)).toBe("sig");
  });

  it("answers 404 for a missing file and for any path that is not a hash or a known route", async () => {
    for (const path of [`/assets/${"d".repeat(64)}`, `/assets/${HASH.toUpperCase()}`, "/assets/../desktop/latest.json", `/assets/${HASH}/x`, "/", "/desktop/", "/phone/directive-none.json"]) {
      expect((await answer(ask(path), store(files), "B")).status, path).toBe(404);
    }
  });

  it("allows GET and HEAD only", async () => {
    expect((await answer(ask("/desktop/latest.json", {}, "POST"), store(files), "B")).status).toBe(405);
    expect((await answer(ask("/desktop/latest.json", {}, "HEAD"), store(files), "B")).status).toBe(200);
  });
});
