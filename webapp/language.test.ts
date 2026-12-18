// The language pictures' route (webapp/language.ts): the path, the key in the bucket, the answer. No network.
import { describe, expect, it } from "vitest";

import { FAN_MADE_CACHE } from "./fan-made.ts";
import { languageKey, languageRequest, languageResponse } from "./language.ts";

const SHA = "0123456789abcdef".repeat(4);

describe("a language picture's path", () => {
  it("is /pictures/, the language code and the SHA-256, for es and de only", () => {
    expect(languageRequest(`/pictures/es/${SHA}`)).toEqual({ code: "es", sha256: SHA });
    expect(languageKey("de", SHA)).toBe(`de/${SHA}`);
    expect(languageRequest(`/pictures/de/${SHA}`)).toEqual({ code: "de", sha256: SHA });
    for (const path of ["/pictures/", "/pictures/es", `/pictures/it/${SHA}`, `/pictures/fr/${SHA}`, `/pictures/es/${SHA}/`, `/pictures/es/${SHA}.jpg`, `/pictures/es/${SHA.toUpperCase()}`, `/pictures/es/${SHA.slice(1)}`, `/pictures/${SHA}`, `/x/pictures/es/${SHA}`]) {
      expect(languageRequest(path), path).toBeNull();
    }
  });
});

describe("a language picture's answer", () => {
  const asked: string[] = [];
  const bucket = {
    get: async (key: string) => {
      asked.push(key);
      return key === `es/${SHA}` ? { body: new Response("jpeg").body as ReadableStream, httpMetadata: { contentType: "application/octet-stream" } } : null;
    },
  };
  const get = (path: string, init?: RequestInit) => new Request(`https://a.test${path}`, init);

  it("leaves a path outside /pictures/ to the rest of the Worker", async () => {
    expect(await languageResponse(get("/fan-made/x"), "/fan-made/x", [], bucket)).toBeNull();
    expect(await languageResponse(get("/picturesx"), "/picturesx", [], bucket)).toBeNull();
  });

  it("answers a held picture as a JPEG that never expires, under the key of its language", async () => {
    const response = await languageResponse(get(`/pictures/es/${SHA}`), `/pictures/es/${SHA}`, [["cross-origin-embedder-policy", "require-corp"]], bucket);
    expect(response?.status).toBe(200);
    expect(await response?.text()).toBe("jpeg");
    expect(response?.headers.get("content-type")).toBe("image/jpeg");
    expect(response?.headers.get("cache-control")).toBe(FAN_MADE_CACHE);
    expect(response?.headers.get("etag")).toBe(`"${SHA}"`);
    expect(response?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(asked).toEqual([`es/${SHA}`]);
  });

  it("answers a 304 without reading the bucket and a HEAD without a body", async () => {
    asked.length = 0;
    const held = await languageResponse(get(`/pictures/es/${SHA}`, { headers: { "if-none-match": `"${SHA}"` } }), `/pictures/es/${SHA}`, [], bucket);
    expect(held?.status).toBe(304);
    const head = await languageResponse(get(`/pictures/es/${SHA}`, { method: "HEAD" }), `/pictures/es/${SHA}`, [], bucket);
    expect(head?.status).toBe(200);
    expect(await head?.text()).toBe("");
    expect(asked).toEqual([`es/${SHA}`]);
  });

  it("answers a 404 that is not stored for a miss, for the other language's file, for any other path under /pictures/ and while no bucket is bound", async () => {
    asked.length = 0;
    for (const path of [`/pictures/de/${SHA}`, `/pictures/es/${"f".repeat(64)}`, "/pictures/", `/pictures/it/${SHA}`, `/pictures/es/${SHA}/x`]) {
      const response = await languageResponse(get(path), path, [], bucket);
      expect(response?.status, path).toBe(404);
      expect(response?.headers.get("cache-control"), path).toBe("no-store");
    }
    expect(asked).toEqual([`de/${SHA}`, `es/${"f".repeat(64)}`]);
    const unbound = await languageResponse(get(`/pictures/es/${SHA}`), `/pictures/es/${SHA}`, [], undefined);
    expect(unbound?.status).toBe(404);
    expect(unbound?.headers.get("cache-control")).toBe("no-store");
  });
});
