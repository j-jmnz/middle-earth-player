// The wide-window fit (table-fit.ts): the factor and the block's side margin for each window and Text size, and that nothing moves up to 1280 x 720 or with the switch off.
import { describe, expect, it } from "vitest";

import { FIT_HEIGHT, FIT_WIDTH, fitFactor, fitInsets, logDockWidth, tableFit } from "./table-fit.ts";
import { TEXT_SCALES, WINDOWS } from "../../../test/harness/wide-windows.ts";

describe("fitFactor", () => {
  it("is the more limiting of width and height against 1280 x 720, rounded down to a step of 0.05, between 1 and 2", () => {
    expect(fitFactor(844, 390)).toBe(1);
    expect(fitFactor(1280, 720)).toBe(1);
    expect(fitFactor(1366, 657)).toBe(1);
    expect(fitFactor(1366, 768)).toBe(1.05);
    expect(fitFactor(1920, 1080)).toBe(1.5);
    expect(fitFactor(2560, 1440)).toBe(2);
    expect(fitFactor(3440, 1440)).toBe(2);
    expect(fitFactor(3840, 2160)).toBe(2);
    expect(fitFactor(2560, 1080)).toBe(1.5);
  });

  it("keeps the same factor over a small resize, and changes it only across a step", () => {
    expect(fitFactor(1600, 900)).toBe(1.25);
    expect(fitFactor(1620, 912)).toBe(1.25);
    expect(fitFactor(1664, 936)).toBe(1.3);
  });

  it("never leaves a logical window under 1280 x 720 at Medium", () => {
    for (const [width, height] of WINDOWS) {
      const f = fitFactor(width, height);
      expect(width / f).toBeGreaterThanOrEqual(Math.min(width, FIT_WIDTH));
      expect(height / f).toBeGreaterThanOrEqual(Math.min(height, FIT_HEIGHT));
    }
  });
});

describe("tableFit", () => {
  it("is the same as without the fit up to 1280 x 720", () => {
    for (const [width, height] of [[844, 390], [1280, 720], [1024, 600], [1280, 400]] as const) expect(tableFit(width, height, true)).toEqual({ factor: 1, side: 0 });
  });

  it("is the same as without the fit with the switch off, in any window", () => {
    for (const [width, height] of WINDOWS) expect(tableFit(width, height, false)).toEqual({ factor: 1, side: 0 });
  });

  it("keeps a block of 16:9 and centres it once the factor is above 1 and the window is wider", () => {
    expect(tableFit(1366, 768, true)).toEqual({ factor: 1.05, side: 11 });
    expect(tableFit(1920, 1080, true)).toEqual({ factor: 1.5, side: 0 });
    expect(tableFit(2560, 1440, true)).toEqual({ factor: 2, side: 0 });
    expect(tableFit(3440, 1440, true)).toEqual({ factor: 2, side: 440 });
    expect(tableFit(3840, 2160, true)).toEqual({ factor: 2, side: 640 });
    expect(tableFit(2560, 1080, true)).toEqual({ factor: 1.5, side: 320 });
  });

  it("uses the whole window, with no side margin, where the factor is 1", () => {
    // A 1366 x 768 screen less the browser's bars, and a window wide and short.
    expect(tableFit(1366, 657, true)).toEqual({ factor: 1, side: 0 });
    expect(tableFit(1920, 720, true)).toEqual({ factor: 1, side: 0 });
    expect(tableFit(2560, 700, true)).toEqual({ factor: 1, side: 0 });
  });

  it("gives the table at every Text size the logical window a 1280 x 720 window gives it, and never a taller one", () => {
    for (const scale of TEXT_SCALES)
      for (const [width, height] of WINDOWS) {
        const { factor, side } = tableFit(width, height, true);
        const block = width - 2 * side;
        const s = factor * scale;
        // The logical block is at least today's at 1280 (or the window, when that is less) and the window is never lower than 720 / scale.
        expect(block / s).toBeGreaterThanOrEqual(Math.min(width, FIT_WIDTH) / scale - 1e-9);
        expect(height / s).toBeGreaterThanOrEqual(Math.min(height, FIT_HEIGHT) / scale - 1e-9);
        expect(block / s).toBeLessThanOrEqual(Math.max(width, FIT_WIDTH) / scale + 1e-9);
      }
  });
});

describe("logDockWidth", () => {
  it("is the trailing margin less a gap at each side, once the two margins hold 300 pt", () => {
    expect(logDockWidth(0)).toBe(0);
    expect(logDockWidth(149)).toBe(0);
    expect(logDockWidth(150)).toBe(134);
    expect(logDockWidth(440)).toBe(424);
  });

  it("is there on an ultrawide window and not on a 16:9 or a 4:3 one", () => {
    expect(logDockWidth(tableFit(2560, 1080, true).side)).toBe(304);
    expect(logDockWidth(tableFit(1920, 1080, true).side)).toBe(0);
    expect(logDockWidth(tableFit(1440, 900, true).side)).toBe(0);
    expect(logDockWidth(tableFit(2560, 1080, false).side)).toBe(0);
  });
});

describe("fitInsets", () => {
  it("adds the side margin to the left and right insets and leaves the top and the bottom", () => {
    expect(fitInsets({ top: 20, right: 8, bottom: 12, left: 4 }, { factor: 2, side: 440 })).toEqual({ top: 20, right: 448, bottom: 12, left: 444 });
  });

  it("hands down the window's own insets with no margin", () => {
    const insets = { top: 20, right: 8, bottom: 12, left: 4 };
    expect(fitInsets(insets, tableFit(1366, 657, true))).toEqual(insets);
  });
});
