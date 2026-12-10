// The feats' grey pictures (pack-feats.ts): every feat and every printed list's seal has its grey file, the grey is the luminance of the earned picture with its alpha kept, and the map of files is the
// one the script writes.
import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { FEATS } from "../../src/campaign/feats/catalogue.ts";
import { FEATS_DIR, FILES_MODULE, filesModule, grey, greyPicture, LOCKED_DIR, pictureIds } from "./pack-feats.ts";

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

  it("keeps the map of files in step with the folder", () => {
    expect(readFileSync(FILES_MODULE, "utf8")).toBe(filesModule(pictureIds()));
  });
});
