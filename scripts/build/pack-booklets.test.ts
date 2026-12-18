import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { BOOKLETS, FAN_MADE_BOOKLETS, OFFICIAL_BOOKLETS } from "../../src/screens/booklets/books.ts";
import { sha256 } from "../data/sources/fetch.ts";
import { createLog } from "../log.ts";
import { BOOKLET_SOURCES, bookletSource, packBooklets, packsFanMade, writeBookletMap } from "./pack-booklets.ts";

const roots: string[] = [];
const log = createLog("test");

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const body = (name: string) => new TextEncoder().encode(`%PDF-1.7 ${name}`);

function stage(cached: Record<string, Uint8Array>) {
  const root = mkdtempSync(path.join(tmpdir(), "pack-booklets-"));
  roots.push(root);
  const pdfCacheDir = path.join(root, "pdf");
  mkdirSync(pdfCacheDir);
  const pinOf = (file: string) => ({ path: `pdf/${file}`, url: `https://example.test/${file}`, sha256: sha256(body(file)), bytes: body(file).length });
  const sources: Record<string, { id: string; files: ReturnType<typeof pinOf>[] }> = {};
  for (const book of BOOKLETS) {
    const source = bookletSource(book);
    sources[source] ??= { id: source, files: [] };
    sources[source].files.push(pinOf(BOOKLET_SOURCES[book.id]));
  }
  const sourcesPath = path.join(root, "sources.json");
  writeFileSync(sourcesPath, JSON.stringify({ sources }));
  for (const [file, bytes] of Object.entries(cached)) writeFileSync(path.join(pdfCacheDir, file), bytes);
  return { sourcesPath, pdfCacheDir, outDir: path.join(root, "booklets") };
}

describe("pack booklets", () => {
  it("names a pinned source for every booklet id: the rules source's, or its publisher's for a fan-made book", () => {
    expect(Object.keys(BOOKLET_SOURCES).sort()).toEqual(BOOKLETS.map((book) => book.id).sort());
    const sources = (JSON.parse(readFileSync(path.join(import.meta.dirname, "../../data/sources.json"), "utf8")) as { sources: Record<string, { files: { path: string }[] }> }).sources;
    for (const book of BOOKLETS) expect(sources[bookletSource(book)]?.files.map((file) => file.path), book.id).toContain(`pdf/${BOOKLET_SOURCES[book.id]}`);
  });

  it("packs the fan-made books only for a build that packs fan-made content", async () => {
    const fetch = async (url: string) => body(path.basename(url));
    const plain = await packBooklets({ ...stage({}), fetch }, log);
    expect(plain.map((book) => book.id)).toEqual(OFFICIAL_BOOKLETS.map((book) => book.id));
    const staged = stage({});
    const fanMade = await packBooklets({ ...staged, fetch, fanMade: true }, log);
    expect(fanMade.map((book) => book.id)).toEqual(BOOKLETS.map((book) => book.id));
    expect(readFileSync(path.join(staged.outDir, "bundled-map.ts"), "utf8")).toContain(`"alep-children-of-eorl": { moduleId: require("./alep-children-of-eorl.pdf") as number`);
    expect(packsFanMade({ PACK_FAN_MADE: "1" })).toBe(true);
    expect(packsFanMade({})).toBe(false);
  });

  it("copies cached PDFs at their pin and fetches the rest", async () => {
    const mec109 = BOOKLET_SOURCES["fellowship-of-the-ring"];
    const ltp = BOOKLET_SOURCES["learn-to-play"];
    const staged = stage({ [mec109]: body(mec109), [ltp]: body("stale") });
    const fetched: string[] = [];
    const packed = await packBooklets(
      {
        ...staged,
        fetch: async (url) => {
          fetched.push(url);
          return body(path.basename(url));
        },
      },
      log,
    );
    expect(packed.map((book) => book.filename)).toEqual(["fellowship-of-the-ring.pdf", "learn-to-play.pdf", "rules-reference.pdf", "the-dark-of-mirkwood.pdf", "dream-chaser.pdf", "ered-mithrin.pdf", "angmar-awakened.pdf", "the-two-towers.pdf", "the-return-of-the-king.pdf"]);
    // Only the stale cached copy and the books with no cached copy are fetched.
    expect(fetched).toEqual([ltp, BOOKLET_SOURCES["rules-reference"], BOOKLET_SOURCES["the-dark-of-mirkwood"], BOOKLET_SOURCES["dream-chaser"], BOOKLET_SOURCES["ered-mithrin"], BOOKLET_SOURCES["angmar-awakened"], BOOKLET_SOURCES["the-two-towers"], BOOKLET_SOURCES["the-return-of-the-king"]].map((file) => `https://example.test/${file}`));
    expect(readFileSync(path.join(staged.outDir, "learn-to-play.pdf"))).toEqual(Buffer.from(body(ltp)));
    const map = readFileSync(path.join(staged.outDir, "bundled-map.ts"), "utf8");
    expect(map).toContain(`"fellowship-of-the-ring": { moduleId: require("./fellowship-of-the-ring.pdf") as number, filename: "${mec109}", bytes: ${body(mec109).length}, sha256: "${sha256(body(mec109))}" },`);
  });

  it("reads a PDF the cache misses from the mirror before its URL, and keeps it in the cache", async () => {
    const staged = stage({});
    const mec109 = BOOKLET_SOURCES["fellowship-of-the-ring"];
    const fetched: string[] = [];
    await packBooklets(
      {
        ...staged,
        mirror: (hash) => Promise.resolve(hash === sha256(body(mec109)) ? body(mec109) : null),
        fetch: async (url) => {
          fetched.push(path.basename(url));
          return body(path.basename(url));
        },
      },
      log,
    );
    expect(fetched).not.toContain(mec109);
    expect(fetched).toHaveLength(OFFICIAL_BOOKLETS.length - 1);
    expect(readFileSync(path.join(staged.pdfCacheDir, mec109))).toEqual(Buffer.from(body(mec109)));
  });

  it("fails when the fetched bytes do not match the pin", async () => {
    const staged = stage({});
    await expect(packBooklets({ ...staged, fetch: async () => body("changed") }, log)).rejects.toThrow(/pinned/);
  });

  it("keeps the committed map empty", () => {
    const map = readFileSync(path.join(import.meta.dirname, "../../src/screens/booklets/bundled-map.ts"), "utf8");
    expect(map).toContain("bundledBooklets: Partial<Record<string, BundledBooklet>> = {};");
  });

  // Metro bundles the packed map in place of the stub, so an export the stub gains and the packed map lacks is missing from the phone bundle (issue #653).
  it("writes a map with the stub's exports", () => {
    const exportsOf = (source: string) => [...source.matchAll(/^export (?:type |const |function )(\w+)/gm)].map((match) => match[1]);
    const root = mkdtempSync(path.join(tmpdir(), "booklet-map-"));
    roots.push(root);
    writeBookletMap(path.join(root, "bundled-map.ts"), []);
    const stub = readFileSync(path.join(import.meta.dirname, "../../src/screens/booklets/bundled-map.ts"), "utf8");
    expect(exportsOf(readFileSync(path.join(root, "bundled-map.ts"), "utf8"))).toEqual(exportsOf(stub));
    expect(exportsOf(stub)).toEqual(["BundledBooklet", "bundledBooklets"]);
  });
});

describe("the booklet sources", () => {
  it("bundle nine official books: the seven campaign books, Learn to Play and the Rules Reference, each from its pinned file", () => {
    expect(OFFICIAL_BOOKLETS.map((book) => book.id)).toEqual(["fellowship-of-the-ring", "learn-to-play", "rules-reference", "the-dark-of-mirkwood", "dream-chaser", "ered-mithrin", "angmar-awakened", "the-two-towers", "the-return-of-the-king"]);
    expect(BOOKLET_SOURCES["rules-reference"]).toBe("mec101_rules_reference.pdf");
    expect(BOOKLET_SOURCES["the-dark-of-mirkwood"]).toBe("dark_of_mirkwood_rulebook_v2.pdf");
    expect(BOOKLET_SOURCES["dream-chaser"]).toBe("mec111_dream-chaser_campaign_expansion.pdf");
    expect(BOOKLET_SOURCES["ered-mithrin"]).toBe("mec115_rules-web.pdf");
    expect(BOOKLET_SOURCES["angmar-awakened"]).toBe("mec108_rules.pdf");
    expect(BOOKLET_SOURCES["the-two-towers"]).toBe("mec112_rulebook_eng.pdf");
    expect(BOOKLET_SOURCES["the-return-of-the-king"]).toBe("mec113_rules-web.pdf");
  });

  it("bundle the rules sheet of each fan-made set with built scenarios, from its publisher's pinned file", () => {
    expect(FAN_MADE_BOOKLETS.map((book) => [book.id, book.publisher])).toEqual([["alep-children-of-eorl", "alep"]]);
    expect(BOOKLET_SOURCES["alep-children-of-eorl"]).toBe("alep-children-of-eorl.pdf");
  });
});
