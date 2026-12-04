// The wide-window fit (table-fit.ts): the factor and the block's side margin for each window and Text size, and that nothing moves up to 1280 x 720 or with the switch off.
import { describe, expect, it } from "vitest";

import { FIT_HEIGHT, FIT_WIDTH, fitFactor, tableFit } from "./table-fit.ts";
import { UI_SCALES } from "../ui-scale.ts";

const WINDOWS: readonly [number, number][] = [[844, 390], [1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [2560, 1080]];
const SCALES = Object.values(UI_SCALES);

describe("fitFactor", () => {
  it("is the more limiting of width and height against 1280 x 720, between 1 and 2", () => {
    expect(fitFactor(844, 390)).toBe(1);
    expect(fitFactor(1280, 720)).toBe(1);
    expect(fitFactor(1366, 768)).toBeCloseTo(1.0667, 3);
    expect(fitFactor(1920, 1080)).toBe(1.5);
    expect(fitFactor(2560, 1440)).toBe(2);
    expect(fitFactor(3440, 1440)).toBe(2);
    expect(fitFactor(3840, 2160)).toBe(2);
    expect(fitFactor(2560, 1080)).toBe(1.5);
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
  it("is the same as today up to 1280 x 720", () => {
    for (const [width, height] of [[844, 390], [1280, 720], [1024, 600], [1280, 400]] as const) expect(tableFit(width, height, true)).toEqual({ factor: 1, side: 0 });
  });

  it("is the same as today with the switch off, in any window", () => {
    for (const [width, height] of WINDOWS) expect(tableFit(width, height, false)).toEqual({ factor: 1, side: 0 });
  });

  it("keeps a block of 16:9 and centres it once the window is wider", () => {
    expect(tableFit(1366, 768, true).side).toBe(0);
    expect(tableFit(1920, 1080, true)).toEqual({ factor: 1.5, side: 0 });
    expect(tableFit(2560, 1440, true)).toEqual({ factor: 2, side: 0 });
    expect(tableFit(3440, 1440, true)).toEqual({ factor: 2, side: 440 });
    expect(tableFit(3840, 2160, true)).toEqual({ factor: 2, side: 640 });
    expect(tableFit(2560, 1080, true)).toEqual({ factor: 1.5, side: 320 });
    expect(tableFit(1920, 720, true)).toEqual({ factor: 1, side: 320 });
  });

  it("gives the table at every Text size the logical window a 1280 x 720 window gives it, and never a taller one", () => {
    for (const scale of SCALES)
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
