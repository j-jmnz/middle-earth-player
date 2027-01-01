// The upscale run (scripts/build/upscale/run.ts) over a fake session and a fake reader: what a card's work caches, that a rerun skips it, the choice per card and the report's merge. No model and no OCR run.
import { mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { sha256 } from "../../data/sources/fetch.ts";
import type { LanguageFile } from "../../data/sources/language-pictures.ts";
import type { TitleReader } from "./ocr.ts";
import { aiEntryFor, readReport, renderReport, writeReport, type UpscaledReport } from "./report.ts";
import { LARGE_SIDE, entryOf, mergeReport, plainPicture, upscaleCards, upscalePicture, withoutHd, type CardWork } from "./run.ts";
import { SCALE, TILE, type TileSession } from "./tiling.ts";

const quiet = { info: () => {}, warn: () => {}, debug: () => {} };

/** Repeats each pixel SCALE x SCALE times, as the tiling test's model does. */
const repeating = (): TileSession & { calls: number } => {
  const session = {
    calls: 0,
    async run(input: Float32Array) {
      session.calls += 1;
      const side = TILE * SCALE;
      const out = new Float32Array(3 * side * side);
      for (let c = 0; c < 3; c += 1) for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) out[c * side * side + y * side + x] = input[c * TILE * TILE + Math.floor(y / SCALE) * TILE + Math.floor(x / SCALE)] ?? 0;
      return out;
    },
  };
  return session;
};

const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 4, background: { r: 200, g: 100, b: 20, alpha: 1 } } }).png().toBuffer().then((buffer) => new Uint8Array(buffer));
const rowOf = (code: string, body: Uint8Array, name?: string): LanguageFile => ({ code, side: "A", url: `https://example.test/${code}.png`, sha256: sha256(body), size: body.byteLength, width: 60, height: 80, type: "png", ...(name ? { name } : {}) });

describe("one picture", () => {
  it("upscales by four, reduces to the long side and keeps a lossless WebP", async () => {
    const result = await upscalePicture(await picture(60, 80), repeating());
    expect([result.width, result.height]).toEqual([240, 320]);
    expect((await sharp(result.image).metadata()).format).toBe("webp");
    const big = await upscalePicture(await picture(400, 600), repeating());
    expect([big.width, big.height]).toEqual([800, 1200]);
  });

  it("flattens a transparent corner onto black and gives the plain resize the same size", async () => {
    const corner = new Uint8Array(await sharp({ create: { width: 20, height: 20, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } } }).png().toBuffer());
    const { data } = await sharp(Buffer.from((await upscalePicture(corner, repeating())).image)).raw().toBuffer({ resolveWithObject: true });
    expect([...data.subarray(0, 3)]).toEqual([0, 0, 0]);
    expect((await sharp(await plainPicture(corner, 80, 80)).metadata()).width).toBe(80);
  });
});

describe("the cards of a run", () => {
  const setup = async () => {
    const cache = mkdtempSync(path.join(tmpdir(), "upscaled-"));
    const bodies = { hero1: await picture(60, 80), hero2: await picture(61, 80), side: await picture(80, 60), unnamed: await picture(62, 80) };
    const rows = [rowOf("01001", bodies.hero1, "Aragorn"), rowOf("02119", bodies.hero2, "Águilas de las Montañas Nubladas"), rowOf("09014", bodies.side, "Reunir Información"), rowOf("01002", bodies.unnamed)];
    const types = new Map([["01001", "hero"], ["02119", "ally"], ["09014", "player-side-quest"], ["01002", "hero"]]);
    const session = repeating();
    const reads: string[] = [];
    // Reads "ARAGORN" from every band: right for the first card, far from the name of the second.
    const reader = (): Promise<TitleReader> => Promise.resolve({ read: async (image) => {
      reads.push(String(image.byteLength));
      return ["ARAGORN"];
    }, close: async () => {} });
    return { cache, rows, types, session, reads, reader, bodies };
  };

  it("chooses the upscaled picture of a card whose title reads right, the original of one with no band or no name, and caches the work", async () => {
    const { cache, rows, types, session, reader, bodies } = await setup();
    const results = await upscaleCards({ rows, types, language: "spanish", cacheDir: cache, log: quiet, loadOriginal: async (row) => (row.code === "01001" ? bodies.hero1 : row.code === "02119" ? bodies.hero2 : row.code === "09014" ? bodies.side : bodies.unnamed), session: async () => session, reader });
    const byCode = Object.fromEntries(results.map((item) => [item.entry.code, item.entry]));
    expect(byCode["01001"]).toMatchObject({ chosen: "ai", aiDistance: 0, plainDistance: 0, file: { type: "webp" } });
    expect(byCode["02119"]).toMatchObject({ chosen: "plain", reason: "the upscaled title is too far from the name", file: { sha256: rows[1]?.sha256, type: "png" } });
    expect(byCode["09014"]).toMatchObject({ chosen: "plain", reason: "no title band for the card's type", aiRead: null });
    expect(byCode["01002"]).toMatchObject({ chosen: "plain", reason: "no name" });
    expect(readdirSync(path.join(cache, "spanish")).filter((name) => name.endsWith(".webp"))).toHaveLength(4);
    expect(session.calls).toBeGreaterThan(0);
  });

  it("reads a cached original again when its card is of another type", async () => {
    const { cache, rows, session, reader, reads, bodies } = await setup();
    const run = (type: string) => upscaleCards({ rows: rows.slice(0, 1), types: new Map([["01001", type]]), language: "spanish", cacheDir: cache, log: quiet, loadOriginal: async () => bodies.hero1, session: async () => session, reader });
    await run("hero");
    const before = reads.length;
    await run("event");
    expect(reads.length).toBe(before + 2);
  });

  it("skips a card whose work is cached: a rerun runs no tile and no OCR", async () => {
    const { cache, rows, types, session, reader, reads } = await setup();
    const options = { rows: rows.slice(0, 2), types, language: "spanish", cacheDir: cache, log: quiet, loadOriginal: async (row: LanguageFile) => (row.code === "01001" ? await picture(60, 80) : await picture(61, 80)), session: async () => session, reader };
    await upscaleCards(options);
    const calls = session.calls;
    const readsBefore = reads.length;
    const again = await upscaleCards(options);
    expect(session.calls).toBe(calls);
    expect(reads.length).toBe(readsBefore);
    expect(again.every((item) => item.seconds === 0)).toBe(true);
  });

  it("keeps a large scan as it is, with no upscale", async () => {
    const { cache, types, session, reader } = await setup();
    const row: LanguageFile = { ...rowOf("01001", new Uint8Array([1]), "Aragorn"), side: "B", width: 700, height: LARGE_SIDE };
    const [result] = await upscaleCards({ rows: [row], types, language: "spanish", cacheDir: cache, log: quiet, loadOriginal: () => Promise.reject(new Error("not read")), session: async () => session, reader });
    expect(result?.entry).toMatchObject({ code: "01001", side: "B", chosen: "plain", reason: "the scan is large already", file: { sha256: row.sha256 } });
    expect(session.calls).toBe(0);
  });

  it("decides again from the cached readings when a name changes", () => {
    const row = rowOf("01001", new Uint8Array([1]), "Aragorn");
    const work: CardWork = { version: 1, original: row.sha256, ai: { sha256: "a".repeat(64), size: 9, width: 3, height: 4 }, band: { x0: 0, y0: 0, x1: 1, y1: 1 }, aiReads: ["ARAGORN"], plainReads: ["ARAGORN"] };
    expect(entryOf(row, work).chosen).toBe("ai");
    expect(entryOf({ ...row, name: "Eleanor" }, work).chosen).toBe("plain");
  });
});

describe("the report", () => {
  const entry = (code: string, chosen: "ai" | "plain", original = "o".repeat(64)) => ({ code, original, chosen, reason: "r", name: "N", aiDistance: 0, plainDistance: 0, aiRead: "N", plainRead: "N", file: { sha256: chosen === "ai" ? "f".repeat(64) : original, size: 1, width: 2, height: 3, type: "webp" as const } });

  it("merges a run over the earlier report by code and sorts by code", () => {
    const before: UpscaledReport = { version: 1, model: "m", ocrData: "d", files: [entry("02", "plain"), entry("01", "ai")] };
    const merged = mergeReport(before, [entry("02", "ai"), entry("03", "plain")]);
    expect(merged.files.map((file) => `${file.code}:${file.chosen}`).sort()).toEqual(["01:ai", "02:ai", "03:plain"]);
    expect(JSON.parse(renderReport(merged)).files.map((file: { code: string }) => file.code)).toEqual(["01", "02", "03"]);
  });

  const picked = (code: string, side: "A" | "B" = "A", original = "o".repeat(64)) => ({ code, side, sha256: original });

  it("keeps a card's two sides apart, side A first", () => {
    const report = mergeReport({ version: 1, model: "m", ocrData: "d", files: [entry("01", "plain")] }, [{ ...entry("01", "ai"), side: "B" }, entry("02", "ai")]);
    expect(JSON.parse(renderReport(report)).files.map((file: { code: string; side?: string }) => `${file.code}${file.side ?? ""}`)).toEqual(["01", "01B", "02"]);
    expect(aiEntryFor(report, picked("01"))).toBeUndefined();
    expect(aiEntryFor(report, picked("01", "B"))?.side).toBe("B");
    expect(aiEntryFor(report, picked("02", "B"))).toBeUndefined();
  });

  it("answers an upscaled entry only for the original it was made from", () => {
    const report: UpscaledReport = { version: 1, model: "m", ocrData: "d", files: [entry("01", "ai"), entry("02", "plain")] };
    expect(aiEntryFor(report, picked("01"))?.code).toBe("01");
    expect(aiEntryFor(report, picked("01", "A", "x".repeat(64)))).toBeUndefined();
    expect(aiEntryFor(report, picked("02"))).toBeUndefined();
    expect(aiEntryFor(null, picked("01"))).toBeUndefined();
  });

  it("is written and read back from data/raw/<language>", () => {
    const raw = mkdtempSync(path.join(tmpdir(), "raw-"));
    expect(readReport("spanish", raw)).toBeNull();
    mkdirSync(path.join(raw, "spanish"));
    const report: UpscaledReport = { version: 1, model: "m", ocrData: "d", files: [entry("01", "ai")] };
    writeReport("spanish", report, raw);
    expect(readReport("spanish", raw)).toEqual(report);
  });
});

describe("a card with a player's larger scan", () => {
  it("is not upscaled: only its other side stays", () => {
    const row = (code: string, side: "A" | "B"): LanguageFile => ({ code, side, url: "u", sha256: "s", size: 1, width: 336, height: 480, type: "png" });
    expect(withoutHd([row("01", "A"), row("01", "B"), row("02", "A")], [{ code: "01", side: "A" }])).toEqual([row("01", "B"), row("02", "A")]);
  });
});
