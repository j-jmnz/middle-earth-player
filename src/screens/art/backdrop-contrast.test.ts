// Mordor's pictures are read, not seen: words sit over them (docs/design-system.md, Backdrops). The defeat, victory and log screens draw the ember and the victory
// with no scrim over the words, and the hubs draw the plain the same way, so every shipped file, whole, is held to the words with nothing laid over it. The brightest part of
// each, a glyph's width of it averaged (a speck of ember is not a field for text), must keep bone, muted, moon, faint, accent and danger at 4.5:1. The files are read here, so a
// picture that is brighter than its words allow fails the day it is replaced. The pictures are also graded: their darkest rock is the theme's night and none of them holds a
// neutral grey (scripts that made them are not committed; this holds what they promise).
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { luminance } from "../kit/colour-math.ts";
import { palettes } from "../kit/palette.js";
import { brightest, read } from "./picture-measure.ts";
import { hexBytes } from "../../ui/tokens.ts";
import { mordorScenes, PICTURE_FILES, type PictureName } from "./backdrop-scenes.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const night = palettes.mordor.night;

const ratio = (text: string, ground: number) => (luminance(text) + 0.05) / (ground + 0.05);
const palette = palettes.mordor;
const WORDS = { bone: palette.bone, muted: palette.muted, moon: palette.moon, faint: palette.faint, accent: palette.accent, danger: palette.danger } as const;
const files = Object.entries(PICTURE_FILES).flatMap(([name, shapes]) => Object.entries(shapes).map(([shape, file]) => ({ name: name as PictureName, shape, file })));

describe("Mordor's pictures", () => {
  it("are bundled: every file exists, and the scenes use the three pictures", () => {
    expect(files.filter(({ file }) => !existsSync(path.join(ROOT, file))).map(({ file }) => file)).toEqual([]);
    const used = new Set(Object.values(mordorScenes).flatMap((scene) => (scene.picture ? [scene.picture] : [])));
    expect([...used].sort()).toEqual(["ember", "plain", "victory"]);
  });

  describe.each(files)("$name $shape", ({ file }) => {
    it("keeps bone, muted, moon, faint, accent and danger at 4.5:1 over its brightest part with no scrim", async () => {
      const ground = brightest(await read(file), 0);
      for (const [word, colour] of Object.entries(WORDS)) expect(ratio(colour, ground), `${word} over ${file}`).toBeGreaterThanOrEqual(4.5);
    });

    it("is graded: its darkest rock is the theme's night and no pixel is a neutral grey", async () => {
      const { data, width, height } = await read(file);
      const [nr, ng, nb] = hexBytes(night);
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
