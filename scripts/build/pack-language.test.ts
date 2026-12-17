// The Spanish and German lists the pack writes (scripts/build/pack-language.ts): rows only, none in git, none in a bundle. A plain pack writes the empty lists and reads nothing; a release's pack
// (PACK_LANGUAGE=1) prepares each original from the cache, the mirror or its URL at its pin, over fakes.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import type { LanguageFile } from "../data/sources/language-pictures.ts";
import { ASK_VARIABLE, LANGUAGES, PREPARED_SIDE, keyOf, listSource, loadOriginal, packLanguage, prepareOriginal, type PrepareOptions } from "./pack-language.ts";
import { MAX_SIDE } from "./pack-scans.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const quiet = { info: () => {}, warn: () => {}, debug: () => {} };

const png = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: { r: 120, g: 40, b: 200 } } }).png().toBuffer().then((buffer) => new Uint8Array(buffer));
const rowFor = (code: string, side: "A" | "B", body: Uint8Array, type: LanguageFile["type"] = "png"): LanguageFile => ({ code, side, url: `https://example.test/${code}.${type}`, sha256: sha256(body), size: body.byteLength, width: 0, height: 0, type });

describe("the committed lists", () => {
  it.each(LANGUAGES)("$file holds no row", ({ file, exportName }) => {
    const source = readFileSync(path.join(ROOT, "src/screens/images/language", file), "utf8");
    expect(source).toContain(`${exportName}: readonly PreparedFile[] = [];`);
  });

  it("is named by no scan map and no bundle", () => {
    expect(readFileSync(path.join(ROOT, "src/screens/images/scan-map.ts"), "utf8")).not.toContain("language");
    for (const { file } of LANGUAGES) expect(listSource(LANGUAGES[0]!, []), file).not.toMatch(/require\(|moduleId|assets\//);
  });

  it("asks with the variable the release sets and prepares at the English size", () => {
    expect(ASK_VARIABLE).toBe("PACK_LANGUAGE");
    expect(PREPARED_SIDE).toBe(MAX_SIDE);
  });
});

describe("preparing an original", () => {
  it("scales a large WebP down to the long side and never enlarges a small PNG, both as JPEG", async () => {
    const big = new Uint8Array(await sharp({ create: { width: 2188, height: 3097, channels: 3, background: "#336" } }).webp().toBuffer());
    const prepared = await sharp(await prepareOriginal(big)).metadata();
    expect([prepared.format, prepared.width, prepared.height]).toEqual(["jpeg", 848, 1200]);
    const small = await sharp(await prepareOriginal(await png(336, 480))).metadata();
    expect([small.format, small.width, small.height]).toEqual(["jpeg", 336, 480]);
  });

  it("gives the same bytes for the same original", async () => {
    const original = await png(500, 700);
    expect(sha256(await prepareOriginal(original))).toBe(sha256(await prepareOriginal(original)));
  });

  it("names side B with a suffix", () => {
    expect(keyOf({ code: "01001", side: "A" })).toBe("01001");
    expect(keyOf({ code: "01001", side: "B" })).toBe("01001.B");
  });
});

describe("the rows a pack writes", () => {
  const scratch = () => {
    const root = mkdtempSync(path.join(tmpdir(), "pack-language-"));
    mkdirSync(path.join(root, "src/screens/images/language"), { recursive: true });
    return root;
  };

  it("writes the empty lists and touches nothing when the release did not ask", async () => {
    const root = scratch();
    const never = () => Promise.reject(new Error("asked"));
    const result = await packLanguage({ root, asked: false, preparedDir: path.join(root, "prepared"), cacheDir: () => path.join(root, "cache"), mirror: never, get: never, rowsOf: () => { throw new Error("read"); }, log: quiet });
    expect(result).toEqual({ spanish: [], german: [] });
    for (const { file, exportName } of LANGUAGES) expect(readFileSync(path.join(root, "src/screens/images/language", file), "utf8")).toContain(`${exportName}: readonly PreparedFile[] = [];`);
    expect(readdirSync(root)).not.toContain("prepared");
  });

  it("prepares each original into a file named by its SHA-256 and lists it, taking a missing file from the mirror then the URL at its pin", async () => {
    const root = scratch();
    const one = await png(336, 480);
    const two = await png(600, 800);
    const rows = [rowFor("01002", "B", two), rowFor("01001", "A", one)];
    const asked: string[] = [];
    const mirror = (hash: string) => Promise.resolve(hash === sha256(one) ? one : null);
    const get = (url: string) => {
      asked.push(url);
      return Promise.resolve({ status: 200, body: two });
    };
    const result = await packLanguage({ root, asked: true, preparedDir: path.join(root, "prepared"), cacheDir: (language) => path.join(root, "cache", language), mirror, get, rowsOf: (language) => (language === "spanish" ? rows : []), log: quiet });
    expect(result.spanish.map((row) => row.key)).toEqual(["01001", "01002.B"]);
    expect(asked).toEqual(["https://example.test/01002.png"]);
    const first = result.spanish[0]!;
    expect(sha256(readFileSync(path.join(root, "prepared/spanish", first.sha256)))).toBe(first.sha256);
    expect(readFileSync(path.join(root, "src/screens/images/language/es.ts"), "utf8")).toContain(`{ key: "01001", sha256: "${first.sha256}", size: ${first.size}, width: 336, height: 480 },`);
    expect(readFileSync(path.join(root, "src/screens/images/language/de.ts"), "utf8")).toContain("GERMAN_FILES: readonly PreparedFile[] = [];");
  });

  it("fails on an original that is not at its pin, never a shorter list", async () => {
    const one = await png(336, 480);
    const row = rowFor("01001", "A", one);
    const root = scratch();
    const options: PrepareOptions = { language: "spanish", rows: [row], cacheDir: path.join(root, "cache"), preparedDir: root, mirror: () => Promise.resolve(null), get: () => Promise.resolve({ status: 200, body: new Uint8Array([1, 2, 3]) }), log: quiet, retryWaitsMs: [] };
    await expect(loadOriginal(row, options)).rejects.toThrow(/pinned/);
  });
});
