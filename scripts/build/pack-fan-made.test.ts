// The fan-made list the pack writes (scripts/build/pack-fan-made.ts): rows only. Only a full build bundles a fan-made picture (pack-full.ts), so the list holds no `require`, no module id and no file path. A plain pack writes the empty list; a release's
// pack (PACK_FAN_MADE=1) keeps a row only when the site holds its file, over a fake `fetch`.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { FAN_MADE_PATH, FAN_MADE_SITE } from "../../src/screens/images/fan-made/files.ts";
import { sha256 } from "../data/sources/fetch.ts";
import { ASK_VARIABLE, SITE, fanMadeRows, fillCache, listSource, reportAbsent, siteStore, type GetFetch, type HeadFetch, type Row } from "./pack-fan-made.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

const row = (key: string, hash: string): Row => ({ key, publisher: "alep", sha256: hash.repeat(64), size: 123456, width: 750, height: 1050 });
const A = row("01234", "a");
const B = row("01234.B", "b");
const C = row("01235", "c");

type Log = Parameters<typeof fanMadeRows>[0]["log"];
const logOf = () => {
  const lines = { info: [] as string[], warn: [] as string[] };
  const log: Log = { info: (line) => lines.info.push(line), warn: (line) => lines.warn.push(line) };
  return { lines, log };
};

/** A site that holds the given hashes and answers 404 for the rest; `asked` lists every request. */
const siteHolding = (held: readonly string[]) => {
  const asked: { url: string; method: string }[] = [];
  const doFetch: HeadFetch = (url, init) => {
    asked.push({ url, method: init.method });
    return Promise.resolve({ status: held.some((hash) => url.endsWith(`/${hash.repeat(64)}`)) ? 200 : 404 });
  };
  const noGet: GetFetch = () => Promise.reject(new Error("read a file"));
  return { asked, store: siteStore(noGet, doFetch) };
};

describe("the fan-made list source", () => {
  it("writes one row a line and nothing that bundles a file", () => {
    const source = listSource([A, { ...B, key: "01235" }]);
    expect(source).toContain(`{ key: "01234", publisher: "alep", sha256: "${"a".repeat(64)}", size: 123456, width: 750, height: 1050 },`);
    expect(source.match(/ key: /g)).toHaveLength(2);
    for (const bundled of ["require(", "moduleId", "assets/", ".png", ".jpg"]) expect(source, bundled).not.toContain(bundled);
  });

  it("writes an empty list for no picture", () => {
    expect(listSource([])).toContain("FAN_MADE_FILES: readonly FanMadeFile[] = [];");
  });

  // A release pack writes the committed file from listSource, so the two must not drift apart (issue #653).
  it("is the committed list.ts with no picture", () => {
    expect(listSource([])).toBe(readFileSync(path.join(ROOT, "src/screens/images/fan-made/list.ts"), "utf8"));
  });

  it("is never read by the scan map: no scan-map entry names a fan-made file", () => {
    const map = readFileSync(path.join(ROOT, "src/screens/images/scan-map.ts"), "utf8");
    expect(map).not.toContain("fan-made");
  });

  it("asks the address the apps ask", () => {
    expect(SITE).toBe(FAN_MADE_SITE);
    expect(FAN_MADE_PATH).toBe("/fan-made/");
    expect(ASK_VARIABLE).toBe("PACK_FAN_MADE");
  });
});

describe("the rows a pack writes", () => {
  it("writes none and asks nothing when the release did not ask", async () => {
    const site = siteHolding(["a"]);
    const { log } = logOf();
    const rows = await fanMadeRows({ asked: false, load: () => { throw new Error("read the pictures"); }, store: site.store, log });
    expect(rows).toEqual([]);
    expect(site.asked).toEqual([]);
  });

  it("keeps every row when the site holds every file, one HEAD for each file", async () => {
    const site = siteHolding(["a", "b", "c"]);
    const { log, lines } = logOf();
    const rows = await fanMadeRows({ asked: true, load: () => [A, B, C, { ...C, key: "01235.B" }], store: site.store, log });
    expect(rows.map((each) => each.key)).toEqual(["01234", "01234.B", "01235", "01235.B"]);
    expect(site.asked).toHaveLength(3);
    expect(site.asked.every((each) => each.method === "HEAD" && each.url.startsWith(`${SITE}/fan-made/`))).toBe(true);
    expect(lines.warn).toEqual([]);
  });

  it("leaves out the rows the site lacks, with one warning that counts them", async () => {
    const site = siteHolding(["b"]);
    const { log, lines } = logOf();
    const rows = await fanMadeRows({ asked: true, load: () => [A, B, C], store: site.store, log });
    expect(rows).toEqual([B]);
    expect(lines.warn).toHaveLength(1);
    expect(lines.warn[0]).toContain(`2 fan-made picture files are neither in .cache/pictures nor in ${SITE}`);
  });

  it("fails the pack for a pinned file the bucket lacks, though the cache holds it", async () => {
    const { log, lines } = logOf();
    const bucket = { name: "ringsplayer-fan-made", complete: true, holds: (hash: string) => Promise.resolve(hash === "b".repeat(64)) };
    await expect(fanMadeRows({ asked: true, load: () => [A, B], store: bucket, log })).rejects.toThrow(/1 fan-made picture file is neither in .cache\/pictures nor in ringsplayer-fan-made: run pnpm webapp fan-made push/);
    expect(lines.warn).toEqual([]);
  });

  it("writes an empty list when the site holds none", async () => {
    const site = siteHolding([]);
    const { log, lines } = logOf();
    expect(await fanMadeRows({ asked: true, load: () => [A, B], store: site.store, log })).toEqual([]);
    expect(lines.warn).toHaveLength(1);
  });

  it("fails with a clear message when the network fails, never an empty list", async () => {
    const { log } = logOf();
    const doFetch: HeadFetch = () => Promise.reject(new Error("getaddrinfo ENOTFOUND ringsplayer.app"));
    await expect(fanMadeRows({ asked: true, load: () => [A], store: siteStore(() => Promise.reject(new Error("read a file")), doFetch), log })).rejects.toThrow(/could not be asked.*ENOTFOUND.*must not ship without its fan-made pictures/s);
  });

  it("fails on an answer that is neither held nor missing", async () => {
    const { log } = logOf();
    const doFetch: HeadFetch = () => Promise.resolve({ status: 503 });
    await expect(fanMadeRows({ asked: true, load: () => [A], store: siteStore(() => Promise.reject(new Error("read a file")), doFetch), log })).rejects.toThrow(/answered 503/);
  });
});

describe("the files a release's pack takes from its store", () => {
  const body = (text: string) => new TextEncoder().encode(text);
  const ONE = body("one");
  const TWO = body("two");
  const THREE = body("three");
  const pinOf = (file: string, bytes: Uint8Array) => ({ sha256: sha256(bytes), file });
  const noHead: HeadFetch = () => Promise.reject(new Error("asked whether a file is held"));

  /** A site that stores the given files under their SHA-256 and answers 404 for the rest; `asked` lists every URL. */
  const siteStoring = (files: readonly Uint8Array[]) => {
    const asked: string[] = [];
    const doFetch: GetFetch = (url) => {
      asked.push(url);
      const found = files.find((file) => url.endsWith(`/${sha256(file)}`));
      return Promise.resolve({ status: found ? 200 : 404, arrayBuffer: () => Promise.resolve(Uint8Array.from(found ?? []).buffer) });
    };
    return { asked, store: siteStore(doFetch, noHead) };
  };

  it("asks only for the files the cache lacks, once a file, writes what the store holds and returns the rest", async () => {
    const site = siteStoring([TWO]);
    const written: Record<string, Uint8Array> = {};
    const { log, lines } = logOf();
    const pins = [pinOf("a.png", ONE), pinOf("b.png", TWO), pinOf("c.png", TWO), pinOf("d.png", THREE)];
    const write = (file: string, bytes: Uint8Array) => {
      written[file] = bytes;
    };
    const absent = await fillCache({ pins, cached: (file) => file === "a.png", write, store: site.store, log });
    expect(site.asked).toEqual([`${SITE}/fan-made/${sha256(TWO)}`, `${SITE}/fan-made/${sha256(THREE)}`]);
    expect(Object.keys(written)).toEqual(["b.png"]);
    expect(absent).toEqual([sha256(THREE)]);
    expect(lines.info[0]).toContain(`1 fan-made picture file taken from ${SITE}`);
  });

  it("asks nothing when the cache holds every file", async () => {
    const site = siteStoring([]);
    const { log } = logOf();
    expect(await fillCache({ pins: [pinOf("a.png", ONE)], cached: () => true, write: () => {}, store: site.store, log })).toEqual([]);
    expect(site.asked).toEqual([]);
  });

  it("reads any store, a bucket included, and fails on a file that is not at its pin", async () => {
    const { log } = logOf();
    const bucket = { name: "ringsplayer-fan-made", get: (hash: string) => Promise.resolve(hash === sha256(ONE) ? TWO : null) };
    await expect(fillCache({ pins: [pinOf("a.png", ONE)], cached: () => false, write: () => {}, store: bucket, log })).rejects.toThrow(/ringsplayer-fan-made gave a file .* not at that pin/);
  });

  it("fails on an unexpected answer and a network failure", async () => {
    const { log } = logOf();
    const pins = [pinOf("a.png", ONE)];
    const busy: GetFetch = () => Promise.resolve({ status: 503, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) });
    await expect(fillCache({ pins, cached: () => false, write: () => {}, store: siteStore(busy, noHead), log })).rejects.toThrow(/answered 503/);
    const down: GetFetch = () => Promise.reject(new Error("getaddrinfo ENOTFOUND ringsplayer.app"));
    await expect(fillCache({ pins, cached: () => false, write: () => {}, store: siteStore(down, noHead), log })).rejects.toThrow(/could not be asked.*ENOTFOUND.*must not ship/s);
  });
});

describe("the pinned files neither the cache nor the store holds", () => {
  it("stop a release's pack when the store is the bucket, since the push was not run for them", () => {
    const { log, lines } = logOf();
    expect(() => reportAbsent(["a", "b"], { name: "ringsplayer-fan-made", complete: true }, log)).toThrow(/2 fan-made picture files are neither in .cache\/pictures nor in ringsplayer-fan-made: run pnpm webapp fan-made push --target production/);
    expect(lines.warn).toEqual([]);
  });

  it("are left out with one warning when the store is the site, which may lag its own deploy", () => {
    const { log, lines } = logOf();
    reportAbsent(["a"], { name: SITE }, log);
    expect(lines.warn).toHaveLength(1);
    expect(lines.warn[0]).toMatch(/not offered/);
  });

  it("say nothing when none is absent", () => {
    const { log, lines } = logOf();
    reportAbsent([], { name: "ringsplayer-fan-made", complete: true }, log);
    expect(lines.warn).toEqual([]);
  });
});
