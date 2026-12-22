import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { cropFrame } from "../../ui/art/crop.ts";
import { COMPANY, TILE_REGION, TILE_SCENE } from "./tile-scene.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");

describe("the Progression tile's picture", () => {
  it("has the pixels its record says and is the file tile-picture.ts requires", async () => {
    const { width, height } = await sharp(path.join(ROOT, TILE_SCENE.file)).metadata();
    expect({ width, height }).toEqual({ width: TILE_SCENE.width, height: TILE_SCENE.height });
    expect(readFileSync(path.join(ROOT, "src/screens/progression/tile-picture.ts"), "utf8")).toContain(`"../../../${TILE_SCENE.file}"`);
  });

  it.each([
    ["a poster", 240, 300],
    ["a wide poster", 280, 175],
    ["a list row's thumb", 86, 64],
  ])("keeps the company whole and above the middle in %s", (_, width, height) => {
    const crop = cropFrame({ width, height }, TILE_SCENE.width / TILE_SCENE.height, TILE_REGION);
    const top = crop.top + COMPANY.y * crop.height;
    const bottom = top + COMPANY.h * crop.height;
    const left = crop.left + COMPANY.x * crop.width;
    expect(top).toBeGreaterThanOrEqual(0);
    expect((top + bottom) / 2).toBeLessThan(height / 2);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + COMPANY.w * crop.width).toBeLessThanOrEqual(width);
  });
});
