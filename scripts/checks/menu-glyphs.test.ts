import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";

// The menus' faces carry the letters and marks of every menu language (docs/architecture.md, Menu words): every font file in assets/fonts has a glyph for each.
const FONT_DIR = join(import.meta.dirname, "../../assets/fonts");
const LETTERS: Readonly<Record<string, string>> = {
  it: "àèéìòùÀÈÉÌÒÙ",
  es: "áéíóúÁÉÍÓÚñÑüÜ¿¡«»",
  de: "äöüÄÖÜß„“‚‘",
};

describe("menu language glyphs in the menu faces", () => {
  const files = readdirSync(FONT_DIR).filter((name) => name.endsWith(".ttf"));
  it("finds the faces", () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
  });
  for (const file of files) {
    for (const [language, letters] of Object.entries(LETTERS)) {
      it(`${file} has the ${language} letters ${letters}`, () => {
        const bytes = readFileSync(join(FONT_DIR, file));
        const font = parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        const missing = [...letters].filter((letter) => font.charToGlyphIndex(letter) === 0);
        expect(missing).toEqual([]);
      });
    }
  }
});
