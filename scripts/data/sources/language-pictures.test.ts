import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { createLog } from "../../log.ts";
import { sha256 } from "./fetch.ts";
import { JPEG, PNG, WEBP_EXTENDED, WEBP_LOSSLESS, WEBP_LOSSY } from "./test-images.ts";
import { keepOriginals, keyOf, languageCacheDir, languagePinPath, languageRow, NotAnImageError, politeGet, renderLanguageRaw, sniffImage } from "./language-pictures.ts";

describe("the real type of a file", () => {
  it("reads a PNG, a JPEG and the three kinds of WebP from the bytes, whatever the file is named", () => {
    expect(sniffImage(PNG)).toEqual({ type: "png", width: 336, height: 480 });
    expect(sniffImage(JPEG)).toEqual({ type: "jpeg", width: 546, height: 781 });
    for (const webp of [WEBP_LOSSY, WEBP_LOSSLESS, WEBP_EXTENDED]) expect(sniffImage(webp)).toEqual({ type: "webp", width: 2188, height: 3097 });
  });

  it("refuses a page that answers in place of a picture", () => {
    expect(() => sniffImage(new TextEncoder().encode("<!DOCTYPE html><html>not found</html>"))).toThrow(NotAnImageError);
    expect(() => sniffImage(Uint8Array.from([1, 2]))).toThrow(NotAnImageError);
  });

  it("names the pinned file by its real type", () => {
    const row = languageRow({ code: "01001", url: "https://example.test/Aragorn.jpg" }, WEBP_LOSSY);
    expect(Object.keys(row)).toEqual(["code", "side", "url", "sha256", "size", "width", "height", "type"]);
    expect(row).toMatchObject({ side: "A", type: "webp", size: WEBP_LOSSY.length, sha256: sha256(WEBP_LOSSY) });
    expect(languagePinPath("german", row)).toBe("pictures-german/01001.webp");
    expect(languagePinPath("spanish", languageRow({ code: "02001", url: "u" }, PNG))).toBe("pictures-spanish/02001.png");
    expect(languagePinPath("german", languageRow({ code: "02001", url: "u" }, JPEG))).toBe("pictures-german/02001.jpg");
    const sideB = languageRow({ code: "02001", side: "B", url: "u" }, PNG);
    expect([keyOf(sideB), languagePinPath("spanish", sideB)]).toEqual(["02001.B", "pictures-spanish/02001.B.png"]);
  });
});

describe("the rows and the cache", () => {
  it("sorts the rows by code and keeps each original under its pinned name", () => {
    const a = languageRow({ code: "02001", url: "u2" }, PNG);
    const b = languageRow({ code: "01001", url: "u1" }, PNG);
    expect(JSON.parse(renderLanguageRaw([a, b])).files.map((row: { code: string }) => row.code)).toEqual(["01001", "02001"]);
    const dir = mkdtempSync(path.join(tmpdir(), "language-"));
    const pins = keepOriginals("spanish", [{ row: a, body: PNG }], dir);
    expect(pins).toEqual([{ path: "pictures-spanish/02001.png", url: "u2", sha256: a.sha256, bytes: PNG.length }]);
    expect(new Uint8Array(readFileSync(path.join(dir, "02001.png")))).toEqual(PNG);
    expect(languageCacheDir("german")).toMatch(/\.cache[\\/]pictures-german$/);
  });
});

describe("the request", () => {
  const log = createLog("language-test");
  const answers = (statuses: number[]) => {
    const seen: { url: string; agent: string | null }[] = [];
    const send = ((url: string, init?: RequestInit) => {
      seen.push({ url, agent: new Headers(init?.headers).get("user-agent") });
      return Promise.resolve(new Response(statuses.length > 1 ? "x" : "body", { status: statuses.shift() ?? 200 }));
    }) as unknown as typeof fetch;
    return { send, seen };
  };

  it("hands a 404 back as a status, not an error, with a generic User-Agent", async () => {
    const { send, seen } = answers([404]);
    expect((await politeGet("https://example.test/a.png", log, send, () => Promise.resolve())).status).toBe(404);
    expect(seen[0]?.agent).toBe("ringsplayer-data-sync/1.0");
  });

  it("tries again after a 503, then answers", async () => {
    const { send, seen } = answers([503, 200]);
    expect((await politeGet("https://example.test/a.png", log, send, () => Promise.resolve())).status).toBe(200);
    expect(seen).toHaveLength(2);
  });
});
