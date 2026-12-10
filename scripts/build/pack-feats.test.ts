// The feats' baked pictures (pack-feats.ts): every feat and every printed list's seal has its grey file and its two bone-edged files (earned and grey), the grey is the luminance of the earned picture with its
// alpha kept, the edge keeps the picture whole on a padded canvas, and the map of files is the one the script writes.
import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { FEATS } from "../../src/campaign/feats/catalogue.ts";
import { EDGE_DIR, EDGE_LOCKED_DIR, edgePad, edgePicture, FEATS_DIR, FILES_MODULE, filesModule, grey, greyPicture, LOCKED_DIR, pictureIds } from "./pack-feats.ts";

describe("the grey feat pictures", () => {
  it("has a grey file for every feat and every earned picture, the same size", async () => {
    const ids = pictureIds();
    for (const feat of FEATS) expect(ids, feat.id).toContain(feat.id);
    for (const id of ids) {
      const earned = await sharp(path.join(FEATS_DIR, `${id}.png`)).metadata();
      const locked = await sharp(path.join(LOCKED_DIR, `${id}.png`)).metadata();
      expect([locked.width, locked.height], id).toEqual([earned.width, earned.height]);
    }
  });

  it("has a bone-edged file, earned and grey, for every feat and seal, on the padded canvas", async () => {
    for (const id of pictureIds()) {
      const earned = await sharp(path.join(FEATS_DIR, `${id}.png`)).metadata();
      const width = (earned.width ?? 0) + 2 * edgePad(earned.width ?? 0);
      const height = (earned.height ?? 0) + 2 * edgePad(earned.height ?? 0);
      for (const dir of [EDGE_DIR, EDGE_LOCKED_DIR]) {
        const meta = await sharp(path.join(dir, `${id}.png`)).metadata();
        expect([meta.width, meta.height, meta.hasAlpha], `${dir} ${id}`).toEqual([width, height, true]);
      }
    }
  });

  it("is the earned picture in Rec. 709 grey with its alpha kept", async () => {
    const id = "the-three-hunters";
    const earned = await sharp(path.join(FEATS_DIR, `${id}.png`)).ensureAlpha().raw().toBuffer();
    const locked = await sharp(path.join(LOCKED_DIR, `${id}.png`)).ensureAlpha().raw().toBuffer();
    expect(locked.length).toBe(earned.length);
    for (let at = 0; at < earned.length; at += 4 * 997) {
      expect(locked[at + 3]).toBe(earned[at + 3]);
      // A clear pixel's colour is not seen.
      if (earned[at + 3] === 0) continue;
      expect(locked[at]).toBe(locked[at + 1]);
      expect(locked[at]).toBe(locked[at + 2]);
      // The palette may round a grey by a step or two.
      expect(Math.abs((locked[at] ?? 0) - grey(earned[at] ?? 0, earned[at + 1] ?? 0, earned[at + 2] ?? 0))).toBeLessThanOrEqual(3);
    }
  });

  it("weighs red, green and blue as Rec. 709 does", () => {
    expect([grey(255, 0, 0), grey(0, 255, 0), grey(0, 0, 255), grey(255, 255, 255)]).toEqual([54, 182, 18, 255]);
  });

  it("writes the same file again from the earned picture", async () => {
    const again = await greyPicture(path.join(FEATS_DIR, "orc-slayer.png"));
    expect(again.equals(readFileSync(path.join(LOCKED_DIR, "orc-slayer.png")))).toBe(true);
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

  it("writes the same edge files again from the earned and the grey picture", async () => {
    const earned = path.join(FEATS_DIR, "orc-slayer.png");
    expect((await edgePicture(earned)).equals(readFileSync(path.join(EDGE_DIR, "orc-slayer.png")))).toBe(true);
    expect((await edgePicture(await greyPicture(earned))).equals(readFileSync(path.join(EDGE_LOCKED_DIR, "orc-slayer.png")))).toBe(true);
  });

  it("keeps the map of files in step with the folder", () => {
    expect(readFileSync(FILES_MODULE, "utf8")).toBe(filesModule(pictureIds()));
  });
});
