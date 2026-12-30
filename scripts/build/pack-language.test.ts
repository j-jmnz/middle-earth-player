// The Spanish and German lists the pack writes (scripts/build/pack-language.ts): rows only, none in git, none in a bundle. A plain pack writes the empty lists and reads nothing; a release's pack
// (PACK_LANGUAGE=1) prepares nothing and lists each language's manifest rows; `pnpm assets language` prepares each original from the cache, the mirror or its URL at its pin. All over fakes.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import { readLanguageRows, type LanguageFile } from "../data/sources/language-pictures.ts";
import { ASK_VARIABLE, LANGUAGES, PREPARED_SIDE, listSource, loadOriginal, manifestRows, noRows, prepareAll, prepareLanguage, prepareOriginal, rowsOf, upscaledReader, writeLists, type PrepareOptions } from "./pack-language.ts";
import { upscaledFile, type UpscaledReport } from "./upscale/report.ts";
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

  it.each(LANGUAGES)("$file is what an empty pack writes", (language) => {
    expect(listSource(language, [])).toBe(readFileSync(path.join(ROOT, "src/screens/images/language", language.file), "utf8"));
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

  it("flattens a transparent corner onto black, not white or a stray colour", async () => {
    const corner = new Uint8Array(await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } } }).png().toBuffer());
    const { data } = await sharp(await prepareOriginal(corner)).raw().toBuffer({ resolveWithObject: true });
    expect([...data.subarray(0, 3)].every((value) => value < 8)).toBe(true);
  });
});

describe("the rows a pack writes", () => {
  const scratch = () => {
    const root = mkdtempSync(path.join(tmpdir(), "pack-language-"));
    mkdirSync(path.join(root, "src/screens/images/language"), { recursive: true });
    return root;
  };
  const warnings: string[] = [];
  const log = { info: () => {}, warn: (message: string) => void warnings.push(message), debug: () => {} };
  const row = (key: string) => ({ key, sha256: "a".repeat(64), size: 5, width: 2, height: 3 });

  it("writes the empty lists and touches nothing for a plain pack", () => {
    const root = scratch();
    writeLists(root, noRows());
    for (const { file, exportName } of LANGUAGES) expect(readFileSync(path.join(root, "src/screens/images/language", file), "utf8")).toContain(`${exportName}: readonly PreparedFile[] = [];`);
    expect(readdirSync(root)).not.toContain("prepared");
  });

  it("lists a release's rows from each language's manifest and prepares nothing", async () => {
    warnings.length = 0;
    const root = scratch();
    const rows = await manifestRows({ read: (code) => Promise.resolve(code === "es" ? [row("01001")] : [row("01002"), row("01003")]), bucket: "b", log });
    expect(rows.spanish.map((each) => each.key)).toEqual(["01001"]);
    expect(rows.german).toHaveLength(2);
    expect(warnings).toEqual([]);
    writeLists(root, rows);
    expect(readFileSync(path.join(root, "src/screens/images/language/es.ts"), "utf8")).toContain('{ key: "01001", sha256: "' + "a".repeat(64) + '", size: 5, width: 2, height: 3 },');
    expect(readdirSync(root)).not.toContain("prepared");
  });

  it("lists a language with no manifest as empty and warns once", async () => {
    warnings.length = 0;
    const rows = await manifestRows({ read: (code) => Promise.resolve(code === "es" ? [row("01001")] : null), bucket: "ringsplayer-language", log });
    expect(rows.spanish).toHaveLength(1);
    expect(rows.german).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/ringsplayer-language\/de\/files\.json is not there/);
  });

  it("lists nothing and warns once without the Cloudflare variables", async () => {
    warnings.length = 0;
    expect(await manifestRows({ read: null, bucket: "b", log })).toEqual({ spanish: [], german: [] });
    expect(warnings).toHaveLength(1);
  });

  it("fails when a manifest cannot be read, never a shorter list", async () => {
    await expect(manifestRows({ read: () => Promise.reject(new Error("Cloudflare could not read")), bucket: "b", log })).rejects.toThrow(/Cloudflare could not read/);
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
    const result = await prepareAll({ preparedDir: path.join(root, "prepared"), cacheDir: (language) => path.join(root, "cache", language), mirror, get, rowsOf: (language) => (language === "spanish" ? rows : []), log: quiet });
    writeLists(root, result);
    expect(result.spanish.map((each) => each.key)).toEqual(["01001", "01002.B"]);
    expect(asked).toEqual(["https://example.test/01002.png"]);
    const first = result.spanish[0]!;
    expect(sha256(readFileSync(path.join(root, "prepared/spanish", first.sha256)))).toBe(first.sha256);
    expect(readFileSync(path.join(root, "src/screens/images/language/es.ts"), "utf8")).toContain(`{ key: "01001", sha256: "${first.sha256}", size: ${first.size}, width: 336, height: 480 },`);
    expect(readFileSync(path.join(root, "src/screens/images/language/de.ts"), "utf8")).toContain("GERMAN_FILES: readonly PreparedFile[] = [];");
  });

  it("takes A Long-extended Party's Spanish originals with the official ones, and German has no fan-made one", () => {
    const alep = readLanguageRows("alep-spanish");
    expect(alep.length).toBeGreaterThan(0);
    expect(rowsOf("spanish")).toEqual([...readLanguageRows("spanish"), ...alep]);
    expect(rowsOf("german")).toEqual(readLanguageRows("german"));
  });

  it("fails on an original that is not at its pin, never a shorter list", async () => {
    const one = await png(336, 480);
    const row = rowFor("01001", "A", one);
    const root = scratch();
    const options: PrepareOptions = { language: "spanish", rows: [row], cacheDir: path.join(root, "cache"), preparedDir: root, mirror: () => Promise.resolve(null), get: () => Promise.resolve({ status: 200, body: new Uint8Array([1, 2, 3]) }), log: quiet, retryWaitsMs: [] };
    await expect(loadOriginal(row, options)).rejects.toThrow(/pinned/);
  });
});

describe("an upscaled Spanish picture", () => {
  const dir = () => mkdtempSync(path.join(tmpdir(), "pack-upscaled-"));
  const reportFor = (row: LanguageFile, upscaled: Uint8Array, chosen: "ai" | "plain"): UpscaledReport => ({
    version: 1,
    model: "m",
    ocrData: "d",
    files: [{ code: row.code, original: row.sha256, chosen, reason: "r", name: "N", aiDistance: 0, plainDistance: 0, aiRead: "N", plainRead: "N", file: { sha256: sha256(upscaled), size: upscaled.byteLength, width: 0, height: 0, type: "webp" } }],
  });
  const webp = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#09c" } }).webp({ lossless: true }).toBuffer().then((buffer) => new Uint8Array(buffer));

  it("is prepared in place of the original when the report says ai, from the cache then the mirror, at its pin", async () => {
    const original = await png(336, 480);
    const upscaled = await webp(840, 1200);
    const row = rowFor("01001", "A", original);
    const cache = dir();
    mkdirSync(path.join(cache, "spanish"), { recursive: true });
    writeFileSync(upscaledFile("spanish", sha256(upscaled), cache), upscaled);
    const reader = upscaledReader({ language: "spanish", mirror: () => Promise.resolve(null), log: quiet, cacheDir: cache, report: reportFor(row, upscaled, "ai") })!;
    expect(await reader(row)).toEqual(upscaled);
    const mirrored = upscaledReader({ language: "spanish", mirror: (hash) => Promise.resolve(hash === sha256(upscaled) ? upscaled : null), log: quiet, cacheDir: dir(), report: reportFor(row, upscaled, "ai") })!;
    expect(await mirrored(row)).toEqual(upscaled);
    const prepared = await sharp(await prepareOriginal((await reader(row))!)).metadata();
    expect([prepared.format, prepared.width, prepared.height]).toEqual(["jpeg", 840, 1200]);
  });

  it("is not read for a plain choice, another original, another language or a file nothing holds", async () => {
    const original = await png(336, 480);
    const upscaled = await webp(840, 1200);
    const row = rowFor("01001", "A", original);
    const warnings: string[] = [];
    const log = { warn: (message: string) => void warnings.push(message) };
    const make = (report: UpscaledReport | null, language: "spanish" | "german" = "spanish") => upscaledReader({ language, mirror: () => Promise.resolve(null), log, cacheDir: dir(), report });
    expect(await make(reportFor(row, upscaled, "plain"))!(row)).toBeNull();
    expect(await make(reportFor({ ...row, sha256: "b".repeat(64) }, upscaled, "ai"))!(row)).toBeNull();
    expect(await make(null)!(row)).toBeNull();
    expect(make(reportFor(row, upscaled, "ai"), "german")).toBeUndefined();
    expect(warnings).toEqual([]);
    expect(await make(reportFor(row, upscaled, "ai"))!(row)).toBeNull();
    expect(warnings).toHaveLength(1);
  });

  it("changes a prepared file only for the card it names: the other row is prepared from its original", async () => {
    const root = dir();
    const one = await png(336, 480);
    const two = await png(300, 400);
    const rows = [rowFor("01001", "A", one), rowFor("01002", "A", two)];
    const upscaled = await webp(840, 1200);
    const result = await prepareLanguage({
      language: "spanish",
      rows,
      cacheDir: path.join(root, "cache"),
      preparedDir: path.join(root, "prepared"),
      mirror: (hash) => Promise.resolve(hash === sha256(one) ? one : hash === sha256(two) ? two : null),
      get: () => Promise.reject(new Error("no request")),
      log: quiet,
      upscaled: (row) => Promise.resolve(row.code === "01001" ? upscaled : null),
    });
    expect(result.map((each) => [each.key, each.width, each.height])).toEqual([["01001", 840, 1200], ["01002", 300, 400]]);
  });
});
