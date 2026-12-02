// The files over the asset limit (webapp/big-files.ts): the list a build writes is read strictly, a path names a file the way the service worker keys it, and the answer is the
// whole file, a 206, a 416, a 304 or a 404 with the site's headers.
import { describe, expect, it } from "vitest";

import { bigFileResponse, bigKey, cacheControlOf, findBigFile, parseBigFileList, type BigBucket, type BigFile, type BigFileList } from "./big-files.ts";

const SHA = "b".repeat(64);
const FILE: BigFile = { path: "assets/assets/booklets/dream chaser.x.pdf", size: 10, sha256: SHA, type: "application/pdf" };
const SITE: [string, string][] = [["cross-origin-opener-policy", "same-origin"], ["cross-origin-embedder-policy", "require-corp"], ["cross-origin-resource-policy", "same-origin"], ["content-security-policy", "default-src 'none'"]];
const LIST: BigFileList = { version: 1, headers: SITE, files: [FILE] };
const BYTES = new TextEncoder().encode("0123456789");

function bucket(): BigBucket & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    async get(key, options) {
      asked.push(options ? `${key} ${options.range.offset}+${options.range.length}` : key);
      if (key !== SHA) return null;
      const part = options ? BYTES.slice(options.range.offset, options.range.offset + options.range.length) : BYTES;
      return { body: new Response(part).body as ReadableStream };
    },
  };
}

const ask = (headers: Record<string, string> = {}, method = "GET") => new Request("https://app.example/x", { method, headers });

describe("the list of big files", () => {
  it("reads what a build writes and nothing else", () => {
    expect(parseBigFileList(JSON.parse(JSON.stringify(LIST)))).toEqual(LIST);
    expect(parseBigFileList({ version: 2, headers: [], files: [] })).toBeNull();
    expect(parseBigFileList({ version: 1, headers: [["a"]], files: [] })).toBeNull();
    expect(parseBigFileList({ version: 1, headers: [], files: [{ ...FILE, sha256: "xyz" }] })).toBeNull();
    expect(parseBigFileList({ version: 1, headers: [], files: [{ ...FILE, size: -1 }] })).toBeNull();
    expect(parseBigFileList(null)).toBeNull();
  });

  it("names a file by its path, a segment spelled encoded or not", () => {
    expect(findBigFile("/assets/assets/booklets/dream%20chaser.x.pdf", LIST)).toBe(FILE);
    expect(findBigFile("/assets/assets/booklets/dream chaser.x.pdf", LIST)).toBe(FILE);
    expect(findBigFile("/assets/assets/booklets/other.pdf", LIST)).toBeNull();
    expect(findBigFile("/%E0%A4%A", LIST)).toBeNull();
  });

  it("keys the bucket by the file's hash", () => {
    expect(bigKey(FILE)).toBe(SHA);
  });

  it("keeps a hashed file for good and asks about any other", () => {
    expect(cacheControlOf("assets/assets/booklets/a.x.pdf")).toContain("immutable");
    expect(cacheControlOf("pdfjs/big.wasm")).toBe("no-cache");
  });
});

describe("the answer for a big file", () => {
  it("sends the whole file with its type, ETag, length and the site's headers", async () => {
    const store = bucket();
    const response = await bigFileResponse(ask(), FILE, LIST, store);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("0123456789");
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-length")).toBe("10");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("etag")).toBe(`"${SHA}"`);
    expect(response.headers.get("cache-control")).toContain("immutable");
    for (const [name, value] of SITE) expect(response.headers.get(name), name).toBe(value);
    expect(store.asked).toEqual([SHA]);
  });

  it("sends a range as a 206 with Content-Range, and reads only that range", async () => {
    for (const [header, range, body] of [["bytes=2-4", "bytes 2-4/10", "234"], ["bytes=7-", "bytes 7-9/10", "789"], ["bytes=-2", "bytes 8-9/10", "89"], ["bytes=8-99", "bytes 8-9/10", "89"]] as const) {
      const store = bucket();
      const response = await bigFileResponse(ask({ range: header }), FILE, LIST, store);
      expect(response.status, header).toBe(206);
      expect(response.headers.get("content-range"), header).toBe(range);
      expect(response.headers.get("content-length"), header).toBe(String(body.length));
      expect(await response.text(), header).toBe(body);
      expect(response.headers.get("cross-origin-embedder-policy"), header).toBe("require-corp");
    }
  });

  it("answers a range past the end with a 416 and the size, and reads nothing", async () => {
    const store = bucket();
    const response = await bigFileResponse(ask({ range: "bytes=10-" }), FILE, LIST, store);
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */10");
    expect(store.asked).toEqual([]);
  });

  it("sends the whole file when If-Range names another version, and the range when it names this one", async () => {
    const other = await bigFileResponse(ask({ range: "bytes=0-1", "if-range": '"old"' }), FILE, LIST, bucket());
    expect(other.status).toBe(200);
    const same = await bigFileResponse(ask({ range: "bytes=0-1", "if-range": `"${SHA}"` }), FILE, LIST, bucket());
    expect(same.status).toBe(206);
  });

  it("answers HEAD from the list, with the length a GET would have, and reads nothing", async () => {
    const store = bucket();
    const whole = await bigFileResponse(ask({}, "HEAD"), FILE, LIST, store);
    expect(whole.status).toBe(200);
    expect(whole.headers.get("content-length")).toBe("10");
    expect(await whole.text()).toBe("");
    const part = await bigFileResponse(ask({ range: "bytes=0-4" }, "HEAD"), FILE, LIST, store);
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-4/10");
    expect(store.asked).toEqual([]);
  });

  it("answers a browser that holds the file with a 304, a weak or listed tag included", async () => {
    for (const tag of [`"${SHA}"`, `W/"${SHA}"`, `"other", "${SHA}"`, "*"]) {
      const store = bucket();
      const response = await bigFileResponse(ask({ "if-none-match": tag }), FILE, LIST, store);
      expect(response.status, tag).toBe(304);
      expect(response.headers.get("etag"), tag).toBe(`"${SHA}"`);
      expect(store.asked, tag).toEqual([]);
    }
    expect((await bigFileResponse(ask({ "if-none-match": '"other"' }), FILE, LIST, bucket())).status).toBe(200);
  });

  it("answers a 404 with the site's headers when the bucket has no such object", async () => {
    const empty: BigBucket = { get: async () => null };
    const response = await bigFileResponse(ask(), FILE, LIST, empty);
    expect(response.status).toBe(404);
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
  });
});
