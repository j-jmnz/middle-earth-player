import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse, type Font } from "opentype.js";
import { describe, expect, it } from "vitest";

// The menus' faces carry the letters and marks of every menu language (docs/architecture.md, Menu words): every font file in assets/fonts has a glyph for each.
const FONT_DIR = join(import.meta.dirname, "../../assets/fonts");
const LETTERS: Readonly<Record<string, string>> = {
  it: "àèéìòùÀÈÉÌÒÙ",
  es: "áéíóúÁÉÍÓÚñÑüÜ¿¡«»",
  de: "äöüÄÖÜß„“‚‘",
  // The space before ; : ? ! and inside « » is U+00A0: the faces have no narrow U+202F.
  fr: "éèêëàâîïôûùüçœæÿÉÈÊËÀÂÎÏÔÛÙÜÇŒÆ«»’\u00a0",
  pt: "áâãàéêíóôõúçÁÂÃÀÉÊÍÓÔÕÚÇ“”’",
};

// Each face is parsed once, on the first language that asks for it.
const parsed = new Map<string, Font>();
function fontOf(file: string): Font {
  let font = parsed.get(file);
  if (font === undefined) {
    const bytes = readFileSync(join(FONT_DIR, file));
    font = parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    parsed.set(file, font);
  }
  return font;
}

describe("menu language glyphs in the menu faces", () => {
  const files = readdirSync(FONT_DIR).filter((name) => name.endsWith(".ttf"));
  it("finds the faces", () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
  });
  for (const file of files) {
    for (const [language, letters] of Object.entries(LETTERS)) {
      it(`${file} has the ${language} letters ${letters}`, () => {
        const font = fontOf(file);
        const missing = [...letters].filter((letter) => font.charToGlyphIndex(letter) === 0);
        expect(missing).toEqual([]);
      });
    }
  }
});
