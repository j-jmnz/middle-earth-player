import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { candidatesFor, createSite, FAN_MADE_STAND_IN, type Site } from "./asset-server.ts";
import { BIG_FILES_FILE, bigFileList, bigFilesText } from "./big-files.ts";
import { assetsIgnore, headersFile } from "./site.ts";

const BOOK = "assets/assets/booklets/book.x.pdf";

let dir: string;
let site: Site;
const get = (route: string, headers: Record<string, string> = {}) => site.fetch(new Request(`http://localhost${route}`, { headers }));

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "webapp-site-"));
  const files: Record<string, string> = {
    "index.html": "<home>",
    "cards.html": "<cards>",
    "settings/index.html": "<settings>",
    "settings/[category].html": "<category>",
    "table/[saveId].html": "<table>",
    "+not-found.html": "<lost>",
    "_expo/dynamic-routes.json": JSON.stringify(["settings/[category].html", "table/[saveId].html"]),
    "_expo/static/js/web/entry-1.js": "run()",
    "loop.m4a": "0123456789",
    [BOOK]: "%PDF-0123456789",
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  writeFileSync(path.join(dir, "_headers"), headersFile(Object.keys(files)));
  // The booklet is over the asset limit: left out of the upload, listed, and answered by the Worker from the stand-in bucket.
  const large = [{ path: BOOK, size: 15 }];
  writeFileSync(path.join(dir, ".assetsignore"), assetsIgnore([{ path: BOOK, size: 99_000_000 }]));
  writeFileSync(path.join(dir, BIG_FILES_FILE), bigFilesText(await bigFileList(dir, large)));
  site = createSite(dir);
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("the site on localhost", () => {
  it("answers a file by its path, a page without its extension, with or without a slash", async () => {
    expect(await (await get("/")).text()).toBe("<home>");
    expect(await (await get("/cards")).text()).toBe("<cards>");
    expect(await (await get("/cards/")).text()).toBe("<cards>");
    expect(await (await get("/settings")).text()).toBe("<settings>");
    expect(await (await get("/_expo/static/js/web/entry-1.js")).text()).toBe("run()");
  });

  it("answers a route with a parameter through the Worker, with the page's headers", async () => {
    const response = await get("/table/abc");
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<table>");
    expect(response.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(response.headers.get("cache-control")).toBe("no-cache, no-transform");
  });

  it("answers anything else through the Worker with the not-found page and a 404", async () => {
    const response = await get("/nowhere/at/all");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<lost>");
    expect(response.headers.get("cache-control")).toBe("no-cache, no-transform");
  });

  it("gives each file the deploy's headers and type", async () => {
    const script = await get("/_expo/static/js/web/entry-1.js");
    expect(script.headers.get("content-type")).toBe("text/javascript");
    expect(script.headers.get("cache-control")).toContain("immutable");
    expect(script.headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(script.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("answers a range with a 206 and a start past the end with a 416", async () => {
    const part = await get("/loop.m4a", { range: "bytes=2-4" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await part.text()).toBe("234");
    expect((await get("/loop.m4a", { range: "bytes=20-" })).status).toBe(416);
  });

  it("answers a file over the asset limit through the Worker from the bucket, with the site's headers and a range", async () => {
    const whole = await get(`/${BOOK}`);
    expect(whole.status).toBe(200);
    expect(await whole.text()).toBe("%PDF-0123456789");
    expect(whole.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(whole.headers.get("content-type")).toBe("application/pdf");
    const part = await get(`/${BOOK}`, { range: "bytes=0-4" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-4/15");
    expect(await part.text()).toBe("%PDF-");
    const head = await site.fetch(new Request(`http://localhost/${BOOK}`, { method: "HEAD" }));
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe("15");
  });

  it("answers a fan-made picture through the Worker from the stand-in bucket, and a hash it lacks with a 404", async () => {
    const sha = "d".repeat(64);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const fan = createSite(dir, new Map([[`${FAN_MADE_STAND_IN}${sha}`, png as Uint8Array<ArrayBuffer>]]));
    const found = await fan.fetch(new Request(`http://localhost/fan-made/${sha}`));
    expect(found.status).toBe(200);
    expect(found.headers.get("content-type")).toBe("image/png");
    expect(found.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(new Uint8Array(await found.arrayBuffer())).toEqual(png);
    expect((await fan.fetch(new Request(`http://localhost/fan-made/${"e".repeat(64)}`))).status).toBe(404);
    expect((await get(`/fan-made/${sha}`)).status).toBe(404);
  });

  it("serves an overlay file in place of the export's", async () => {
    const changed = createSite(dir, new Map([["cards.html", "<cards 2>"], ["sw.js", "worker"]]));
    expect(await (await changed.fetch(new Request("http://localhost/cards"))).text()).toBe("<cards 2>");
    expect(await (await changed.fetch(new Request("http://localhost/sw.js"))).text()).toBe("worker");
  });
});

describe("the files a path may name", () => {
  it("lists them in order", () => {
    expect(candidatesFor("/")).toEqual(["index.html"]);
    expect(candidatesFor("/a/b")).toEqual(["a/b", "a/b.html", "a/b/index.html"]);
    expect(candidatesFor("/a/b/")).toEqual(["a/b/index.html", "a/b.html"]);
    expect(candidatesFor("/a/%5Bx%5D")).toEqual(["a/[x]", "a/[x].html", "a/[x]/index.html"]);
  });

  it("refuses a path that leaves the export", () => {
    expect(candidatesFor("/../secret")).toBeNull();
    expect(candidatesFor("/%E0%A4%A")).toBeNull();
  });
});
