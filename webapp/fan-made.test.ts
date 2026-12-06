// The fan-made route's parts (webapp/fan-made.ts); webapp/worker.test.ts runs the route through the Worker.
import { describe, expect, it } from "vitest";

import { FAN_MADE_CACHE, fanMadeHash, fanMadePath, fanMadeResponse } from "./fan-made.ts";

const SHA = "0123456789abcdef".repeat(4);

describe("a fan-made picture's path", () => {
  it("is the folder and the SHA-256, and only that", () => {
    expect(fanMadePath(SHA)).toBe(`/fan-made/${SHA}`);
    expect(fanMadeHash(fanMadePath(SHA))).toBe(SHA);
    for (const path of ["/fan-made/", "/fan-made", `/fan-made/${SHA}/`, `/fan-made/${SHA}.png`, `/fan-made/${SHA.slice(1)}`, `/fan-made/${SHA.toUpperCase()}`, `/x/fan-made/${SHA}`, `/assets/${SHA}`]) {
      expect(fanMadeHash(path), path).toBeNull();
    }
  });
});

describe("a fan-made picture's answer", () => {
  const bucket = { get: async (key: string) => (key === SHA ? { body: new Response("x").body as ReadableStream } : null) };

  it("types an object with no stored type as plain bytes and caches a hit for good and a miss not at all", async () => {
    const hit = await fanMadeResponse(new Request("https://a.test/x"), SHA, [], bucket);
    expect(hit.headers.get("content-type")).toBe("application/octet-stream");
    expect(hit.headers.get("cache-control")).toBe(FAN_MADE_CACHE);
    const miss = await fanMadeResponse(new Request("https://a.test/x"), "f".repeat(64), [], bucket);
    expect(miss.status).toBe(404);
    expect(miss.headers.get("cache-control")).toBe("no-store");
    expect(miss.headers.get("etag")).toBeNull();
  });
});
