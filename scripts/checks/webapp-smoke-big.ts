// The web app smoke's check of a file over Cloudflare's asset limit (webapp-smoke.ts; docs/architecture.md, Web app). Such a file is no static asset: the Worker answers it
// from R2 on the same origin. Locally the asset server stands a bucket in for R2 (scripts/webapp/stand-in-bucket.ts); against a deployed site this reads the real bucket, so a missing object,
// a wrong binding or a header the Worker lacks shows here. The file is read by a plain request first (headers, ranges, ETag), then by the page through the service worker as a booklet is read:
// one range first, after which the worker keeps the whole file, so it opens with no network.
import type { Page } from "playwright";

import { FILES_CACHE } from "../../src/ui/web/offline-cache.ts";
import { BIG_FILES_PATH, bigKey, cacheControlOf, parseBigFileList, type BigFile } from "../../webapp/big-files.ts";
import { assert, Skipped } from "./webapp-smoke-kit.ts";
import { goOffline, goOnline, type SettleRun } from "./webapp-smoke-settle.ts";

type Run = SettleRun;

/** The list the site serves, and its largest file; null when the list has none. */
async function largest(base: string): Promise<BigFile | null> {
  const response = await fetch(`${base}${BIG_FILES_PATH}`);
  assert(response.ok, `${BIG_FILES_PATH} answered ${response.status}`);
  const list = parseBigFileList(await response.json());
  assert(list !== null, `${BIG_FILES_PATH} is not a list of big files`);
  return [...list.files].sort((a, b) => b.size - a.size)[0] ?? null;
}

// What a plain request gets: the headers the static assets get, a range as a 206, a past-the-end range as a 416, a held file as a 304.
async function plainRequests(base: string, file: BigFile): Promise<string> {
  const url = `${base}/${file.path.split("/").map(encodeURIComponent).join("/")}`;
  const head = await fetch(url, { method: "HEAD" });
  assert(head.status === 200, `HEAD ${file.path} answered ${head.status}`);
  assert(head.headers.get("content-length") === String(file.size), `HEAD says ${head.headers.get("content-length")} bytes, the list ${file.size}`);
  assert(head.headers.get("content-type") === file.type, `the type is ${head.headers.get("content-type")}, not ${file.type}`);
  assert(head.headers.get("accept-ranges") === "bytes", "the file does not accept ranges");
  assert(head.headers.get("etag") === `"${bigKey(file)}"`, `the ETag is ${head.headers.get("etag")}`);
  assert(head.headers.get("cache-control") === cacheControlOf(file.path), `Cache-Control is ${head.headers.get("cache-control")}`);
  assert(head.headers.get("cross-origin-embedder-policy") === "require-corp" && head.headers.get("cross-origin-opener-policy") === "same-origin", "the file lacks the isolation headers");
  assert(head.headers.get("cross-origin-resource-policy") === "same-origin", "the file lacks CORP");
  assert((head.headers.get("content-security-policy") ?? "").includes("default-src"), "the file lacks the CSP");
  const first = await fetch(url, { headers: { range: "bytes=0-4" } });
  const bytes = new Uint8Array(await first.arrayBuffer());
  assert(first.status === 206 && bytes.length === 5 && first.headers.get("content-range") === `bytes 0-4/${file.size}`, `bytes=0-4 answered ${first.status} ${first.headers.get("content-range")} (${bytes.length} bytes)`);
  if (file.type === "application/pdf") assert(new TextDecoder().decode(bytes) === "%PDF-", `a booklet starts with "${new TextDecoder().decode(bytes)}", not %PDF-`);
  const last = await fetch(url, { headers: { range: "bytes=-5" } });
  assert(last.status === 206 && last.headers.get("content-range") === `bytes ${file.size - 5}-${file.size - 1}/${file.size}`, `bytes=-5 answered ${last.status} ${last.headers.get("content-range")}`);
  await last.arrayBuffer();
  const past = await fetch(url, { headers: { range: `bytes=${file.size}-` } });
  assert(past.status === 416 && past.headers.get("content-range") === `bytes */${file.size}`, `a range past the end answered ${past.status} ${past.headers.get("content-range")}`);
  const held = await fetch(url, { headers: { "if-none-match": `"${bigKey(file)}"` } });
  assert(held.status === 304, `If-None-Match answered ${held.status}, not 304`);
  return url;
}

// The worker keeps the whole file in the background: polled from here, since the answer to a poll is a plain boolean (a Promise returned to waitForFunction is not a reliable test).
async function kept(page: Page, pathname: string, size: number): Promise<void> {
  const held = () => page.evaluate(async ([name, path]) => (await (await caches.open(name as string)).match(path as string)) !== undefined, [FILES_CACHE, pathname]);
  for (let waited = 0; !(await held()); waited += 500) {
    assert(waited < 120_000, `the worker did not keep ${pathname} within two minutes of its first range`);
    await page.waitForTimeout(500);
  }
  const stored = await page.evaluate(async ([name, path]) => (await (await (await caches.open(name as string)).match(path as string))?.blob())?.size ?? -1, [FILES_CACHE, pathname]);
  assert(stored === size, `the worker kept ${stored} bytes of ${pathname}, not ${size}`);
}

/** The check; skipped when the export has no file over the limit. */
export async function bigFile(run: Run): Promise<string> {
  const { base, page } = run;
  const file = await largest(base);
  if (file === null) throw new Skipped("the export has no file over Cloudflare's asset limit");
  const url = await plainRequests(base, file);
  const pathname = new URL(url).pathname;
  await goOnline(run, "file over the asset limit");
  // The page asks for the first range as pdf.js does; the worker answers from the network and keeps the whole file behind it.
  const first = await page.evaluate(async (path) => {
    const response = await fetch(path, { headers: { range: "bytes=0-9" } });
    return { status: response.status, range: response.headers.get("content-range"), size: (await response.arrayBuffer()).byteLength };
  }, pathname);
  assert(first.status === 206 && first.size === 10 && first.range === `bytes 0-9/${file.size}`, `the page's first range answered ${first.status} ${first.range} (${first.size} bytes)`);
  await kept(page, pathname, file.size);
  const settled = await goOffline(run, "file over the asset limit");
  const offline = await page.evaluate(async (path) => {
    const whole = await fetch(path);
    const part = await fetch(path, { headers: { range: "bytes=0-9" } });
    return { status: whole.status, size: (await whole.arrayBuffer()).byteLength, rangeStatus: part.status, range: part.headers.get("content-range"), coep: whole.headers.get("cross-origin-embedder-policy") };
  }, pathname);
  await goOnline(run, "file over the asset limit");
  assert(offline.status === 200 && offline.size === file.size, `offline the file answered ${offline.status} with ${offline.size} bytes, not ${file.size}`);
  assert(offline.rangeStatus === 206 && offline.range === `bytes 0-9/${file.size}`, `offline a range answered ${offline.rangeStatus} ${offline.range}`);
  assert(offline.coep === "require-corp", "the kept file lost its COEP");
  return `${file.path.split("/").pop()} (${file.size} bytes) answers ranges, a 304 and a 416 from the bucket, and is kept whole after one range; ${settled}`;
}
