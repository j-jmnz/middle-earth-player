// The feats' baked pictures (pack-feats.ts): every feat and every printed list's seal has a bone-edged file, the edge keeps the picture whole on a padded canvas, and the map of files is the one the script writes.
import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { FEATS } from "../../src/campaign/feats/catalogue.ts";
import { EDGE_DIR, edgePad, edgePicture, FEATS_DIR, FILES_MODULE, filesModule, pictureIds } from "./pack-feats.ts";

describe("the bone-edged feat pictures", () => {
  it("has a picture for every feat and a bone-edged file for every feat and seal, on the padded canvas", async () => {
    const ids = pictureIds();
    for (const feat of FEATS) expect(ids, feat.id).toContain(feat.id);
    for (const id of ids) {
      const earned = await sharp(path.join(FEATS_DIR, `${id}.png`)).metadata();
      const width = (earned.width ?? 0) + 2 * edgePad(earned.width ?? 0);
      const height = (earned.height ?? 0) + 2 * edgePad(earned.height ?? 0);
      const meta = await sharp(path.join(EDGE_DIR, `${id}.png`)).metadata();
      expect([meta.width, meta.height, meta.hasAlpha], id).toEqual([width, height, true]);
    }
  });

  it("lays the picture whole over its edge: the middle is its own pixels, and the halo is clear at the canvas edge", async () => {
    const id = "the-three-hunters";
    const picture = await sharp(path.join(FEATS_DIR, `${id}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const pad = edgePad(picture.info.width);
    const baked = await sharp(await edgePicture(path.join(FEATS_DIR, `${id}.png`))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const side = baked.info.width;
    for (const [x, y] of [[192, 192], [100, 200], [250, 160]] as const) {
      const from = (y * picture.info.width + x) * 4;
      const to = ((y + pad) * side + x + pad) * 4;
      // An opaque pixel of the picture is the same pixel over its edge (a palette may round a step).
      if ((picture.data[from + 3] ?? 0) < 250) continue;
      for (let c = 0; c < 3; c++) expect(Math.abs((baked.data[to + c] ?? 0) - (picture.data[from + c] ?? 0))).toBeLessThanOrEqual(12);
    }
    // The canvas edge holds no halo or shadow.
    for (let at = 0; at < side; at += 17) {
      expect(baked.data[at * 4 + 3]).toBeLessThanOrEqual(2);
      expect(baked.data[(at * side) * 4 + 3]).toBeLessThanOrEqual(2);
    }
  });

  it("writes the same edge file again from the picture", async () => {
    const earned = path.join(FEATS_DIR, "orc-slayer.png");
    expect((await edgePicture(earned)).equals(readFileSync(path.join(EDGE_DIR, "orc-slayer.png")))).toBe(true);
  });

  it("keeps the map of files in step with the folder", () => {
    expect(readFileSync(FILES_MODULE, "utf8")).toBe(filesModule(pictureIds()));
  });
});
