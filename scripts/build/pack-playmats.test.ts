// The playmats' pack (docs/design-system.md, Backdrops, Playmats): the mat found on its white photo, a grade that keeps the table's words readable in both tones, and what a missing
// picture does to the bundle. The pictures are drawn here, since the real ones are not in git; the pack itself holds each real file to the same limit.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";

import { glyphRange, type Raw } from "../../src/screens/art/picture-measure.ts";
import { luminance } from "../../src/screens/kit/colour-math.ts";
import { palettes } from "../../src/screens/kit/palette.js";
import { MAT_TONES, matFile, PLAYMATS, type Playmat } from "../../src/ui/playmats/playmats.ts";
import { sha256 } from "../data/sources/fetch.ts";
import { PLAYMAT_SOURCE, playmatCachePath, playmatPin } from "../data/sources/playmats.ts";
import { createLog } from "../log.ts";
import { grade, luminanceLimit, MARK_CONTRAST, MAT_CONTRAST, matBox, packPlaymats, readable, wordColours } from "./pack-playmats.ts";

const log = createLog("test");
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

type Colour = readonly [number, number, number];
const drawn = (width: number, height: number, at: (x: number, y: number) => Colour): Raw => {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 3);
  return { data, width, height };
};
// A picture with a black corner, a white one and colours between: the hardest a mat can be on the words.
const harsh = drawn(256, 128, (x, y) => (x < 32 && y < 32 ? [0, 0, 0] : x > 224 && y > 96 ? [255, 255, 255] : [x, y * 2, 120]));
const flat = (value: number) => drawn(128, 64, () => [value, value, value]);

const photo = (): Promise<Buffer> => {
  const { data, width, height } = drawn(300, 300, (x, y) => (x >= 20 && x < 280 && y >= 80 && y < 220 ? [x % 200, 90, y % 200] : [255, 255, 255]));
  return sharp(data, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
};

describe("the mat on its photo", () => {
  it("is the box that is not white", () => {
    expect(matBox(drawn(100, 100, (x, y) => (x >= 10 && x < 90 && y >= 30 && y < 70 ? [80, 60, 40] : [255, 255, 255])))).toEqual({ left: 10, top: 30, width: 80, height: 40 });
  });

  it("is refused on an empty photo", () => {
    expect(() => matBox(flat(255))).toThrow("shows no mat");
  });
});

describe("the grade", () => {
  it.each(MAT_TONES)("keeps every word of the %s tone readable on any picture", (tone) => {
    for (const picture of [harsh, flat(0), flat(128), flat(255)]) expect(readable(grade(picture, tone), tone)).toBe(true);
    expect(readable(tone === "dark" ? flat(255) : flat(0), tone)).toBe(false);
  });

  it("holds the limit to the hardest text colour of the themes a tone is drawn in", () => {
    expect(MAT_CONTRAST).toBeGreaterThanOrEqual(4.5);
    expect(wordColours("dark").length).toBe(2 * wordColours("light").length);
    const ratio = (one: number, other: number) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
    const themes = { dark: [palettes.dark, palettes.mordor], light: [palettes.light] };
    for (const tone of MAT_TONES) {
      const limit = luminanceLimit(tone);
      for (const colour of wordColours(tone)) expect(ratio(luminance(colour), limit), `${tone} ${colour}`).toBeGreaterThanOrEqual(MAT_CONTRAST - 1e-9);
      for (const { accentLine } of themes[tone]) expect(ratio(luminance(accentLine), limit), `${tone} ticks`).toBeGreaterThanOrEqual(MARK_CONTRAST - 1e-9);
    }
  });

  it("still shows the picture: a light and a dark part stay apart in both tones", () => {
    for (const tone of MAT_TONES) {
      const { darkest, brightest } = glyphRange(grade(harsh, tone));
      expect((brightest + 0.05) / (darkest + 0.05), tone).toBeGreaterThan(1.15);
    }
  });
});

describe("the pack", () => {
  async function stage(mats: readonly Playmat[]) {
    const root = mkdtempSync(path.join(tmpdir(), "pack-playmats-"));
    roots.push(root);
    const body = await photo();
    const cacheDir = path.join(root, "cache");
    const outDir = path.join(root, "out");
    for (const dir of [cacheDir, outDir]) mkdirSync(dir);
    for (const mat of mats) writeFileSync(playmatCachePath(mat, cacheDir), body);
    const sourcesPath = path.join(root, "sources.json");
    const files = PLAYMATS.map((mat) => ({ path: playmatPin(mat), url: `https://example.test/${mat}.jpg`, sha256: sha256(body), bytes: body.length }));
    writeFileSync(sourcesPath, JSON.stringify({ sources: { [PLAYMAT_SOURCE]: { id: PLAYMAT_SOURCE, files } } }));
    return { body, cacheDir, outDir, sourcesPath, waits: [] };
  }

  it("writes a file for each tone, removes a file no mat owns, and fails on a mat it cannot fetch once the others are written", async () => {
    const staged = await stage(["hobbit"]);
    writeFileSync(path.join(staged.outDir, ".gitkeep"), "");
    writeFileSync(path.join(staged.outDir, "old-dark.webp"), "x");
    const get = async (): Promise<Uint8Array> => Promise.reject(new Error("HTTP 404"));
    await expect(packPlaymats({ ...staged, get }, log)).rejects.toThrow(/no picture for fellowship \(HTTP 404\); flame-of-the-west/);
    expect(readdirSync(staged.outDir).sort()).toEqual([".gitkeep", ...MAT_TONES.map((tone) => `${matFile("hobbit", tone)}.webp`)].sort());
  });

  it("takes a picture from the mirror before its source, keeps it, and refuses one that is not at its pin", async () => {
    const staged = await stage([]);
    const mirror = async (): Promise<Uint8Array> => staged.body;
    const get = async (): Promise<Uint8Array> => Promise.reject(new Error("not asked"));
    await packPlaymats({ ...staged, mirror, get }, log);
    expect(readdirSync(staged.outDir)).toHaveLength(PLAYMATS.length * MAT_TONES.length);
    expect(sha256(new Uint8Array(readFileSync(playmatCachePath("hobbit", staged.cacheDir))))).toBe(sha256(staged.body));

    const other = await stage([]);
    await expect(packPlaymats({ ...other, get: async () => new TextEncoder().encode("another picture") }, log)).rejects.toThrow("Run pnpm data sync playmats");
    expect(readdirSync(other.outDir)).toEqual([]);
    expect(existsSync(playmatCachePath("hobbit", other.cacheDir))).toBe(false);
  });
});
