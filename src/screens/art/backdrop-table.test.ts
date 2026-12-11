// Mordor's table picture (docs/design-system-table.md, Overview): the Eye is no wider than the phase rail's narrowest word and stands above it, the rail's words and the dials
// read on the rock beside them, and the glow stays in the top third. The picture is laid at its own size from the top edge, centred on the window (TABLE_PICTURE), so the
// rail, which stands on the window's middle, is always under the same part of it; the numbers below are the rail's, in points at Medium, from its code and a measured table.
import { describe, expect, it } from "vitest";

import { BAR_TOP, RAIL_MAX, TOP_BAR } from "../../play/chrome/top-bar-layout.ts";
import { hexBytes } from "../../ui/tokens.ts";
import { luminance } from "../kit/colour-math.ts";
import { palettes } from "../kit/palette.js";
import { mordorScenes, scenes, scenesByTheme, TABLE_PICTURE } from "./backdrop-scenes.ts";
import { brightest, read, type Raw } from "./picture-measure.ts";

const palette = palettes.mordor;
const ratio = (text: string, ground: number) => (luminance(text) + 0.05) / (ground + 0.05);

// Measured on the table in Chromium (phase-rail.tsx: Marcellus SC 17 pt tracked 4; the narrowest phase word, "Quest", drawn without its last tracking) and read from the
// rail's testIDs: the top edge of the phase line, and the foot of the ticks under it.
const QUEST_WORD = 61;
const PHASE_TOP = 20;
const TICKS_FOOT = 48;
// The narrowest window the table is laid for, in points at Medium (the dials' zone must clear the rail at it): the dials sit at its left.
const NARROWEST = 640;
const DIALS_WIDTH = 240;

/** Points at Medium to the file's pixels. */
const pixelsPerPoint = (raw: Raw) => raw.width / TABLE_PICTURE.width;

describe("the table's picture", () => {
  it("is the Mordor table's scene alone, with no embers, and no other theme's scene holds it", () => {
    expect(mordorScenes.table.pinned).toBe(TABLE_PICTURE);
    expect(mordorScenes.table.picture).toBeUndefined();
    expect(mordorScenes.table.embers).toBeUndefined();
    expect(mordorScenes.table.fog).toEqual([]);
    for (const theme of ["dark", "light"] as const) expect(scenesByTheme[theme].table.pinned).toBeUndefined();
    expect(scenes.table.pinned).toBeUndefined();
  });

  it("has an Eye no wider than the narrowest phase word, centred on the rail and standing above it", async () => {
    const raw = await read(TABLE_PICTURE.file);
    expect(raw.width / raw.height).toBeCloseTo(TABLE_PICTURE.width / TABLE_PICTURE.height, 2);
    const eye = { from: Infinity, to: -Infinity, foot: 0 };
    // The Eye's fire: bright red, in the picture's top rows and middle third (the cracks of the rock are fainter).
    for (let y = 0; y < raw.height / 8; y++) {
      for (let x = Math.floor(raw.width / 3); x < Math.ceil((2 * raw.width) / 3); x++) {
        if (raw.data[(y * raw.width + x) * 3]! < 160) continue;
        eye.from = Math.min(eye.from, x);
        eye.to = Math.max(eye.to, x);
        eye.foot = Math.max(eye.foot, y);
      }
    }
    const k = pixelsPerPoint(raw);
    expect(((eye.from + eye.to) / 2 / raw.width), "the Eye's centre").toBeCloseTo(TABLE_PICTURE.eye.x, 2);
    expect((eye.to - eye.from) / raw.width, "the Eye's width, as TABLE_PICTURE says").toBeCloseTo(TABLE_PICTURE.eye.width, 2);
    expect(TABLE_PICTURE.width * TABLE_PICTURE.eye.width, "the Eye is no wider than the narrowest phase word").toBeLessThanOrEqual(QUEST_WORD);
    expect(eye.foot / k, "the Eye ends above the phase line").toBeLessThan(PHASE_TOP);
    expect(Math.abs(TABLE_PICTURE.eye.x - 0.5) * TABLE_PICTURE.width, "the Eye stands on the window's middle").toBeLessThan(1);
  });

  it("keeps the rail's words at 4.5:1 on the brightest part of the picture under the rail", async () => {
    const raw = await read(TABLE_PICTURE.file);
    const k = pixelsPerPoint(raw);
    // The rail's box: its widest (RAIL_MAX) about the window's middle, from the phase line to the ticks' foot (the whole bar, BAR_TOP to BAR_TOP + TOP_BAR, holds it).
    expect(PHASE_TOP).toBeGreaterThan(BAR_TOP);
    expect(TICKS_FOOT).toBeLessThan(BAR_TOP + TOP_BAR);
    const ground = brightest(raw, 0, { x: raw.width / 2 - (RAIL_MAX / 2) * k, y: PHASE_TOP * k, w: RAIL_MAX * k, h: (TICKS_FOOT - PHASE_TOP) * k });
    // The phase in bone, the neighbors in faint, the stop mark in accent.
    for (const word of ["bone", "muted", "faint", "accent"] as const) expect(ratio(palette[word], ground), `${word} over the rail`).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the threat dial's red ring at 3:1 on the rock where the picture reaches the dials, and the rock below the top third as dark", async () => {
    const raw = await read(TABLE_PICTURE.file);
    const k = pixelsPerPoint(raw);
    // At the narrowest window the picture spans nearly all of it, so the dials' row (top left) lies on the picture's top left.
    const left = (NARROWEST - TABLE_PICTURE.width) / 2;
    const dials = brightest(raw, 0, { x: 0, y: 0, w: (DIALS_WIDTH - left) * k, h: (BAR_TOP + TOP_BAR) * k });
    expect(ratio(palette.threat, dials), "the red ring over the dials' corner").toBeGreaterThanOrEqual(3);
    // The cards, rings and pills stand on dark rock from the top third down.
    const below = brightest(raw, 0, { x: 0, y: raw.height / 3, w: raw.width, h: (2 * raw.height) / 3 });
    expect(ratio(palette.threat, below), "the red ring over the rock below the top third").toBeGreaterThanOrEqual(3);
    expect(ratio(palette.bone, below)).toBeGreaterThanOrEqual(7);
  });

  it("falls into the ground at its sides and foot, so the felt takes over with no seam", async () => {
    const raw = await read(TABLE_PICTURE.file);
    const night = hexBytes(palette.night);
    const near = (x: number, y: number) => [0, 1, 2].every((c) => Math.abs(raw.data[(y * raw.width + x) * 3 + c]! - night[c]!) <= 6);
    for (let y = 0; y < raw.height; y += 8) {
      expect(near(0, y), `left edge row ${y}`).toBe(true);
      expect(near(raw.width - 1, y), `right edge row ${y}`).toBe(true);
    }
    for (let x = 0; x < raw.width; x += 8) expect(near(x, raw.height - 1), `foot column ${x}`).toBe(true);
  });
});
