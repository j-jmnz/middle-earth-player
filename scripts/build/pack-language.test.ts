// The Spanish and German lists the pack writes (scripts/build/pack-language.ts): rows only, none in git, none in a bundle. A plain pack writes the empty lists and reads nothing; a release's pack
// (PACK_LANGUAGE=1) prepares nothing and lists each language's manifest rows; `pnpm assets language` prepares each original from the cache, the mirror or its URL at its pin. All over fakes.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import { manifestHash } from "../webapp/language-push.ts";
import { keyOf, readHdRows, readLanguageRows, type HdFile, type LanguageFile } from "../data/sources/language-pictures.ts";
import { ASK_VARIABLE, LANGUAGES, PREPARED_SIDE, listSource, loadOriginal, manifestRows, noRows, preferHd, prepareAll, preparePartly, readPreparedFrom, writePreparedFrom, prepareLanguage, prepareOriginal, rowsOf, upscaledReader, writeLists, type PrepareOptions } from "./pack-language.ts";
import { languageArguments, mergeRows, onlyRows, preparePartial, type PartialOptions } from "./pack-language-partial.ts";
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
    // An upright original of a card that lies on its side (`TURNED`, spanish-hd.ts).
    const turned = await sharp(await prepareOriginal(await png(750, 1050), 90)).metadata();
    expect([turned.width, turned.height]).toEqual([1050, 750]);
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
    expect(rowsOf("spanish")).toEqual(preferHd([...readLanguageRows("spanish"), ...alep], readHdRows()));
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

const scanRow = (code: string, hash: string): HdFile => ({ code, side: "A", file: `${code}.png`, sha256: hash, size: 1, width: 750, height: 1050, type: "png" });

describe("a player's larger scan", () => {
  const site = (code: string): LanguageFile => ({ code, side: "A", url: "https://example.test/x", sha256: "s".repeat(64), size: 1, width: 336, height: 480, type: "png" });

  it("takes the place of the site's picture of its card and side, and adds a card the site lacks", () => {
    const rows = preferHd([site("02001"), site("02002")], [scanRow("02002", "h"), scanRow("040076", "n")]);
    expect(rows.map((row) => [row.code, row.from, row.url === ""])).toEqual([["02001", undefined, false], ["02002", "spanish-hd", true], ["040076", "spanish-hd", true]]);
    const every = rowsOf("spanish");
    expect(new Set(every.map(keyOf)).size).toBe(every.length);
    expect(every.filter((row) => row.from === "spanish-hd")).toHaveLength(readHdRows().length);
    expect(every.some((row) => row.code === "040076")).toBe(true);
  });

  it("is read from its own cache folder or the mirror at its own size, never from an address", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "pack-hd-"));
    const body = await png(750, 1050);
    const row = preferHd([], [scanRow("02001", sha256(body))])[0]!;
    const options: PrepareOptions = { language: "spanish", rows: [row], cacheDir: path.join(root, "cache"), hdDir: path.join(root, "hd"), preparedDir: path.join(root, "prepared"), mirror: () => Promise.resolve(null), get: () => Promise.reject(new Error("no request")), log: quiet };
    await expect(loadOriginal(row, options)).rejects.toThrow(/data mirror pull spanish-hd/);
    const prepared = await prepareLanguage({ ...options, mirror: () => Promise.resolve(body) });
    expect([prepared[0]?.width, prepared[0]?.height]).toEqual([750, 1050]);
    expect(sha256(readFileSync(path.join(root, "hd", "02001.png")))).toBe(sha256(body));
  });
});

describe("a partial preparation", () => {
  const prepared = (key: string, hash = "n") => ({ key, sha256: hash.repeat(64), size: 9, width: 1, height: 1 });
  const site = (code: string): LanguageFile => ({ code, side: "A", url: "u", sha256: "", size: 1, width: 1, height: 1, type: "png" });
  const rows = preferHd([site("01001"), site("02001"), site("300001")], [scanRow("02001", "h")]);
  const keysOf = (source: string) => new Set(source === "spanish" ? ["01001", "02001"] : ["300001"]);
  const options = (over: Partial<PartialOptions>): PartialOptions => ({
    only: { source: "spanish-hd" },
    read: () => Promise.resolve([prepared("01001", "k"), prepared("02001", "o")]),
    bucket: "b",
    languages: LANGUAGES,
    rowsOf: (language) => (language === "spanish" ? rows : [site("01001")]),
    keysOf,
    empty: noRows(),
    prepare: (_language, chosen) => Promise.resolve(chosen.map((row) => prepared(keyOf(row)))),
    log: quiet,
    ...over,
  });

  it("takes a source's pictures, or some cards'", () => {
    expect(onlyRows(rows, { source: "spanish-hd" }, keysOf).map((row) => row.code)).toEqual(["02001"]);
    expect(onlyRows(rows, { source: "spanish" }, keysOf).map((row) => row.code)).toEqual(["01001"]);
    expect(onlyRows(rows, { source: "alep-spanish" }, keysOf).map((row) => row.code)).toEqual(["300001"]);
    expect(onlyRows(rows, { codes: ["02001", "300001"] }, keysOf).map((row) => row.code)).toEqual(["02001", "300001"]);
  });

  it("keeps every row of the manifest and puts the prepared ones in their places", async () => {
    const { rows: result, from } = await preparePartial(options({}));
    expect(from).toEqual({ es: manifestHash([prepared("01001", "k"), prepared("02001", "o")]) });
    expect(result.spanish).toEqual([prepared("01001", "k"), prepared("02001")]);
    expect(result.german).toEqual([]);
    expect(mergeRows([prepared("01001")], [prepared("040076")]).map((row) => row.key)).toEqual(["01001", "040076"]);
  });

  it("stops without a manifest to keep the rows of", async () => {
    await expect(preparePartial(options({ read: null }))).rejects.toThrow(/CLOUDFLARE_API_TOKEN/);
    await expect(preparePartial(options({ read: () => Promise.resolve(null) }))).rejects.toThrow(/files.json is not there/);
    await expect(preparePartial(options({ read: () => Promise.reject(new Error("could not read")) }))).rejects.toThrow(/could not read/);
    await expect(preparePartial(options({ only: { codes: ["99999"] } }))).rejects.toThrow(/no picture/);
    await expect(preparePartial(options({ only: { codes: ["02001", "99999"] } }))).rejects.toThrow(/no picture of 99999/);
    await expect(preparePartial(options({ read: () => Promise.resolve([]) }))).rejects.toThrow(/lists nothing/);
  });

  it("is asked with --only and --codes, and a misspelt one throws", () => {
    expect(languageArguments([])).toBeNull();
    expect(languageArguments(["--only", "spanish-hd", "--codes", "02001,02002"])).toEqual({ source: "spanish-hd", codes: ["02001", "02002"] });
    for (const argv of [["--only", "spanishhd"], ["--only"], ["--codes"], ["--code", "02001"], ["spanish-hd"]]) expect(() => languageArguments(argv)).toThrow();
  });

  it("records the manifest it was made from, and any other preparation takes the record away", () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "pack-partial-")), "in", "partial.json");
    writePreparedFrom({ es: "a" }, file);
    expect(readPreparedFrom(file)).toEqual({ es: "a" });
    writePreparedFrom(null, file);
    expect(readPreparedFrom(file)).toBeNull();
  });

  it("stops at an upscaled picture it cannot get, so the small original never takes its place", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "pack-partial-"));
    const body = await png(336, 480);
    const row = rowFor("01001", "A", body);
    const report: UpscaledReport = { version: 1, model: "m", ocrData: "d", files: [{ code: "01001", original: row.sha256, chosen: "ai", reason: "r", name: "N", aiDistance: 0, plainDistance: 0, aiRead: "N", plainRead: "N", file: { sha256: "e".repeat(64), size: 1, width: 1, height: 1, type: "webp" } }] };
    const prepare = preparePartly({ preparedDir: path.join(root, "prepared"), cacheDir: () => path.join(root, "cache"), upscaledDir: path.join(root, "upscaled"), report, mirror: (hash) => Promise.resolve(hash === row.sha256 ? body : null), get: () => Promise.reject(new Error("no request")), log: quiet });
    await expect(prepare("spanish", [row])).rejects.toThrow(/neither cached nor in the mirror/);
  });
});
