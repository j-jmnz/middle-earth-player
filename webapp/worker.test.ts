// The web app's Worker (webapp/worker.ts) over a stand-in for the asset server and the bucket: a route with a parameter is answered as its page is, a reload's 304 included,
// a file over the asset limit from the bucket, and any other path with the not-found page and a 404.
import { describe, expect, it } from "vitest";

import type { BigFileList } from "./big-files.ts";
import worker, { type Env } from "./worker.ts";

const BOOK = { path: "assets/assets/booklets/dream-chaser.x.pdf", size: 10, sha256: "a".repeat(64), type: "application/pdf" };
const LIST: BigFileList = { version: 1, headers: [["cross-origin-embedder-policy", "require-corp"]], files: [BOOK] };

const PICTURE = "a9".repeat(32);
const PICTURE_BYTES = "PNG-BYTES";

function assets(): Env & { asked: { path: string; conditional: boolean }[]; read: string[]; pictures: string[] } {
  const pictures: string[] = [];
  const asked: { path: string; conditional: boolean }[] = [];
  const read: string[] = [];
  return {
    asked,
    read,
    pictures,
    FAN_MADE: {
      get: async (key) => {
        pictures.push(key);
        return key === PICTURE ? { body: new Response(PICTURE_BYTES).body as ReadableStream, httpMetadata: { contentType: "image/png" } } : null;
      },
    },
    BIG_FILES: {
      get: async (key, options) => {
        read.push(`${key}${options ? ` ${options.range.offset}+${options.range.length}` : ""}`);
        const bytes = new TextEncoder().encode("0123456789").slice(options?.range.offset ?? 0, options ? options.range.offset + options.range.length : undefined);
        return key === BOOK.sha256 ? { body: new Response(bytes).body as ReadableStream } : null;
      },
    },
    ASSETS: {
      fetch: async (request: Request) => {
        const path = new URL(request.url).pathname;
        const conditional = request.headers.has("if-none-match");
        asked.push({ path, conditional });
        if (path === "/_expo/dynamic-routes.json") return Response.json(["table/[saveId].html"]);
        if (path === "/_expo/big-files.json") return Response.json(LIST);
        if (conditional) return new Response(null, { status: 304, headers: { etag: '"page"' } });
        return new Response(`<html>${path}</html>`, { headers: { "content-type": "text/html", "cross-origin-embedder-policy": "require-corp" } });
      },
    },
  };
}

describe("the web app's Worker", () => {
  it("answers a route with a parameter with its page and the page's headers", async () => {
    const env = assets();
    const response = await worker.fetch(new Request("https://app.example/table/abc"), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(await response.text()).toBe("<html>/table/%5BsaveId%5D</html>");
  });

  it("answers a reload that already holds the page with the asset server's 304", async () => {
    const response = await worker.fetch(new Request("https://app.example/table/abc", { headers: { "if-none-match": '"page"' } }), assets());
    expect(response.status).toBe(304);
  });

  it("answers any other path with the whole not-found page and a 404, whatever the request's conditions", async () => {
    const env = assets();
    const response = await worker.fetch(new Request("https://app.example/nowhere/at/all", { headers: { "if-none-match": '"page"' } }), env);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<html>/%2Bnot-found</html>");
    // A page's Cache-Control, so Cloudflare adds no beacon to it.
    expect(response.headers.get("cache-control")).toBe("no-cache, no-transform");
    expect(env.asked.at(-1)).toEqual({ path: "/%2Bnot-found", conditional: false });
  });

  it("answers a file over the asset limit from the bucket, with the site's headers", async () => {
    const env = assets();
    const response = await worker.fetch(new Request(`https://app.example/${BOOK.path}`), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(await response.text()).toBe("0123456789");
    expect(env.read).toEqual([BOOK.sha256]);
  });

  it("answers a range of that file with a 206 and reads only that range from the bucket", async () => {
    const env = assets();
    const response = await worker.fetch(new Request(`https://app.example/${BOOK.path}`, { headers: { range: "bytes=2-4" } }), env);
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await response.text()).toBe("234");
    expect(env.read).toEqual([`${BOOK.sha256} 2+3`]);
  });

  it("answers a HEAD for that file without a read of the bucket", async () => {
    const env = assets();
    const response = await worker.fetch(new Request(`https://app.example/${BOOK.path}`, { method: "HEAD" }), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-length")).toBe("10");
    expect(env.read).toEqual([]);
  });

  it("answers a fan-made picture by its SHA-256 from its own bucket, with the site's headers and a cache that never expires", async () => {
    const env = assets();
    const response = await worker.fetch(new Request(`https://app.example/fan-made/${PICTURE}`), env);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(PICTURE_BYTES);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("etag")).toBe(`"${PICTURE}"`);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(env.pictures).toEqual([PICTURE]);
    expect(env.read).toEqual([]);
  });

  it("answers a 404 for a hash the bucket lacks and the not-found page's 404 for a path that is no hash", async () => {
    const env = assets();
    const missing = await worker.fetch(new Request(`https://app.example/fan-made/${"8".repeat(64)}`), env);
    expect(missing.status).toBe(404);
    expect(missing.headers.get("cache-control")).toBe("no-store");
    expect(missing.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    for (const path of ["/fan-made/short", `/fan-made/${PICTURE.toUpperCase()}`, `/fan-made/${PICTURE}/x`, "/fan-made/"]) {
      const response = await worker.fetch(new Request(`https://app.example${path}`), env);
      expect(response.status, path).toBe(404);
    }
    expect(env.pictures).toEqual(["8".repeat(64)]);
  });

  it("answers a 404 with no store for any hash while the deploy binds no fan-made bucket, and serves everything else as before", async () => {
    const { FAN_MADE: _unbound, ...env } = assets();
    const response = await worker.fetch(new Request(`https://app.example/fan-made/${PICTURE}`, { headers: { "if-none-match": `"${PICTURE}"` } }), env);
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect((await worker.fetch(new Request(`https://app.example/${BOOK.path}`), env)).status).toBe(200);
  });

  it("answers a browser that holds the picture with a 304 and no read of the bucket, and a HEAD with no body", async () => {
    const env = assets();
    const held = await worker.fetch(new Request(`https://app.example/fan-made/${PICTURE}`, { headers: { "if-none-match": `"${PICTURE}"` } }), env);
    expect(held.status).toBe(304);
    expect(env.pictures).toEqual([]);
    const head = await worker.fetch(new Request(`https://app.example/fan-made/${PICTURE}`, { method: "HEAD" }), env);
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
  });

  it("answers a language picture from its own bucket, and every other path under /pictures/ with a 404", async () => {
    const reads: string[] = [];
    const env = { ...assets(), LANGUAGE_PICTURES: { get: async (key: string) => (reads.push(key), key === `es/${PICTURE}` ? { body: new Response("JPEG").body as ReadableStream } : null) } };
    const hit = await worker.fetch(new Request(`https://app.example/pictures/es/${PICTURE}`), env);
    expect(hit.status).toBe(200);
    expect(hit.headers.get("content-type")).toBe("image/jpeg");
    expect(await hit.text()).toBe("JPEG");
    for (const path of ["/pictures/", `/pictures/it/${PICTURE}`, `/pictures/de/${PICTURE}`]) expect((await worker.fetch(new Request(`https://app.example${path}`), env)).status, path).toBe(404);
    expect(reads).toEqual([`es/${PICTURE}`, `de/${PICTURE}`]);
    const { LANGUAGE_PICTURES: _unbound, ...unbound } = env;
    expect((await worker.fetch(new Request(`https://app.example/pictures/es/${PICTURE}`), unbound)).status).toBe(404);
  });

  it("refuses a method that changes something", async () => {
    const response = await worker.fetch(new Request("https://app.example/table/abc", { method: "POST" }), assets());
    expect(response.status).toBe(405);
  });
});
