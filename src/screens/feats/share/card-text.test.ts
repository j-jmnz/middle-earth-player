import type { SkFont } from "@shopify/react-native-skia";
import { describe, expect, test } from "vitest";

import { glyphRun, leftEdge } from "./card-text.ts";

// A font whose glyph id is the character code and whose every glyph is 10 wide, except "i" (4).
const font = {
  getGlyphIDs: (text: string) => [...text].map((c) => c.charCodeAt(0)),
  getGlyphWidths: (ids: number[]) => ids.map((id) => (id === 105 ? 4 : 10)),
} as unknown as SkFont;

describe("glyphRun", () => {
  test("advances each glyph by its width", () => {
    const run = glyphRun(font, "ai", 0);
    expect(run.positions).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    expect(run.width).toBe(14);
  });
  test("letter spacing follows every glyph, the last included, as a canvas counts it", () => {
    const run = glyphRun(font, "aia", 3);
    expect(run.positions.map((p) => p.x)).toEqual([0, 13, 20]);
    expect(run.width).toBe(33);
  });
  test("an empty line is empty", () => {
    expect(glyphRun(font, "", 6).width).toBe(0);
  });
});

describe("leftEdge", () => {
  test("left, centre and right", () => {
    expect(leftEdge(100, 40, "left")).toBe(100);
    expect(leftEdge(100, 40, "centre")).toBe(80);
    expect(leftEdge(100, 40, "right")).toBe(60);
  });
});
