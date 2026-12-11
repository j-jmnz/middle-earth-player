// Mordor's pictures are read, not seen: words sit over them (docs/design-system.md, Backdrops). The brightest part of each shipped file, a glyph's width of
// it averaged (a speck of ember is not a field for text), must keep bone, muted, accent and danger at 4.5:1 under the reading scrim, and bone, muted and accent
// without it on the pictures of the hubs (the plain: Campaigns, Scenarios, the path, the briefing, every calm page). The files are read here, so a picture that is
// brighter than its words allow fails the day it is replaced. The pictures are also graded: their darkest rock is the theme's night and none of them holds a
// neutral grey (scripts that made them are not committed; this holds what they promise).
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { luminance } from "../kit/colour-math.ts";
import { READING_SCRIM } from "../kit/reading-scrim.ts";
import { palettes } from "../kit/palette.js";
import { mordorScenes, PICTURE_FILES, type PictureName } from "./backdrop-scenes.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const night = palettes.mordor.night;
const channels = (hex: string) => [16, 8, 0].map((shift) => (Number.parseInt(hex.slice(1), 16) >> shift) & 255) as [number, number, number];

type Raw = { data: Buffer; width: number; height: number };
const pictures = new Map<string, Raw>();
async function read(file: string): Promise<Raw> {
  const known = pictures.get(file);
  if (known) return known;
  const { data, info } = await sharp(path.join(ROOT, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const raw = { data, width: info.width, height: info.height };
  pictures.set(file, raw);
  return raw;
}

const linear = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
// Relative luminance of every pixel, with the scrim laid over it (the ground's own colour at `scrim`) in sRGB, as the page's View blends it.
function luminances({ data, width, height }: Raw, scrim: number): Float64Array {
  const ground = channels(night);
  const out = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = [0, 1, 2].map((c) => (data[i * 3 + c] ?? 0) * (1 - scrim) + ground[c]! * scrim) as [number, number, number];
    out[i] = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }
  return out;
}

/** The brightest part: the largest mean luminance of any window a 64th of the picture's width across (about a glyph), by an integral image. */
function brightest(raw: Raw, scrim: number): number {
  const { width, height } = raw;
  const L = luminances(raw, scrim);
  const w = Math.max(3, Math.floor(width / 64));
  const stride = width + 1;
  const sum = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += L[y * width + x]!;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1]! + row;
    }
  }
  let best = 0;
  for (let y = 0; y + w <= height; y++) {
    for (let x = 0; x + w <= width; x++) {
      const total = sum[(y + w) * stride + x + w]! - sum[y * stride + x + w]! - sum[(y + w) * stride + x]! + sum[y * stride + x]!;
      best = Math.max(best, total / (w * w));
    }
  }
  return best;
}

const ratio = (text: string, ground: number) => (luminance(text) + 0.05) / (ground + 0.05);
const palette = palettes.mordor;
const WORDS = { bone: palette.bone, muted: palette.muted, accent: palette.accent, danger: palette.danger } as const;
const files = Object.entries(PICTURE_FILES).flatMap(([name, shapes]) => Object.entries(shapes).map(([shape, file]) => ({ name: name as PictureName, shape, file })));

describe("Mordor's pictures", () => {
  it("are bundled: every file exists, and the scenes use the three pictures", () => {
    expect(files.filter(({ file }) => !existsSync(path.join(ROOT, file))).map(({ file }) => file)).toEqual([]);
    const used = new Set(Object.values(mordorScenes).flatMap((scene) => (scene.picture ? [scene.picture] : [])));
    expect([...used].sort()).toEqual(["ember", "plain", "victory"]);
  });

  describe.each(files)("$name $shape", ({ name, file }) => {
    it("keeps bone, muted, accent and danger at 4.5:1 over its brightest part under the reading scrim", async () => {
      const ground = brightest(await read(file), READING_SCRIM);
      for (const [word, colour] of Object.entries(WORDS)) expect(ratio(colour, ground), `${word} over ${file}`).toBeGreaterThanOrEqual(4.5);
    });

    // The hubs' words sit on the plain with no scrim.
    it.runIf(name === "plain")("keeps bone, muted and accent at 4.5:1 over its brightest part with no scrim", async () => {
      const ground = brightest(await read(file), 0);
      for (const word of ["bone", "muted", "accent"] as const) expect(ratio(WORDS[word], ground), `${word} over ${file}`).toBeGreaterThanOrEqual(4.5);
    });

    it("is graded: its darkest rock is the theme's night and no pixel is a neutral grey", async () => {
      const { data, width, height } = await read(file);
      const [nr, ng, nb] = channels(night);
      let darkest = Infinity;
      let neutral = 0;
      for (let i = 0; i < width * height; i++) {
        const [r, g, b] = [data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!];
        darkest = Math.min(darkest, r + g + b);
        // A red cast: green and blue stay well under red wherever the pixel is bright enough to show a colour.
        if (r > 40 && Math.min(g, b) > 0.85 * r) neutral++;
      }
      expect(darkest).toBeLessThanOrEqual(nr + ng + nb + 6);
      expect(neutral / (width * height)).toBeLessThan(0.0005);
    });
  });
});
