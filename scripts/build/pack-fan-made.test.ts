// The fan-made list the pack writes (scripts/build/pack-fan-made.ts): rows only. A fan-made picture is in no bundle, so the list holds no `require`, no module id and no file path. A plain pack writes the empty list; a release's
// pack (PACK_FAN_MADE=1) keeps a row only when the site holds its file, over a fake `fetch`.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { FAN_MADE_PATH, FAN_MADE_SITE } from "../../src/screens/images/fan-made/files.ts";
import { ASK_VARIABLE, SITE, fanMadeRows, listSource, type HeadFetch, type Row } from "./pack-fan-made.ts";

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
  return { asked, doFetch };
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
    const rows = await fanMadeRows({ asked: false, load: () => { throw new Error("read the pictures"); }, doFetch: site.doFetch, log });
    expect(rows).toEqual([]);
    expect(site.asked).toEqual([]);
  });

  it("keeps every row when the site holds every file, one HEAD for each file", async () => {
    const site = siteHolding(["a", "b", "c"]);
    const { log, lines } = logOf();
    const rows = await fanMadeRows({ asked: true, load: () => [A, B, C, { ...C, key: "01235.B" }], doFetch: site.doFetch, log });
    expect(rows.map((each) => each.key)).toEqual(["01234", "01234.B", "01235", "01235.B"]);
    expect(site.asked).toHaveLength(3);
    expect(site.asked.every((each) => each.method === "HEAD" && each.url.startsWith(`${SITE}/fan-made/`))).toBe(true);
    expect(lines.warn).toEqual([]);
  });

  it("leaves out the rows the site lacks, with one warning that counts them", async () => {
    const site = siteHolding(["b"]);
    const { log, lines } = logOf();
    const rows = await fanMadeRows({ asked: true, load: () => [A, B, C], doFetch: site.doFetch, log });
    expect(rows).toEqual([B]);
    expect(lines.warn).toHaveLength(1);
    expect(lines.warn[0]).toContain("2 of 3 fan-made picture files are not on");
  });

  it("writes an empty list when the site holds none", async () => {
    const site = siteHolding([]);
    const { log, lines } = logOf();
    expect(await fanMadeRows({ asked: true, load: () => [A, B], doFetch: site.doFetch, log })).toEqual([]);
    expect(lines.warn).toHaveLength(1);
  });

  it("fails with a clear message when the network fails, never an empty list", async () => {
    const { log } = logOf();
    const doFetch: HeadFetch = () => Promise.reject(new Error("getaddrinfo ENOTFOUND ringsplayer.app"));
    await expect(fanMadeRows({ asked: true, load: () => [A], doFetch, log })).rejects.toThrow(/could not be asked.*ENOTFOUND.*must not ship without its fan-made pictures/s);
  });

  it("fails on an answer that is neither held nor missing", async () => {
    const { log } = logOf();
    const doFetch: HeadFetch = () => Promise.resolve({ status: 503 });
    await expect(fanMadeRows({ asked: true, load: () => [A], doFetch, log })).rejects.toThrow(/answered 503/);
  });
});
