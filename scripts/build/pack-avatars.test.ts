// The avatar masters (pack-avatars.ts): a master is white with its mist in the alpha channel, packed at 256 px on its long side, and
// src/ui/art/avatar-frames.ts records what the file holds, so a master that changes without its record fails here.
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { AVATAR_FRAMES, AVATAR_KINDS } from "../../src/ui/art/avatar-frames.ts";
import { AVATARS_DIR, MASTER_SIDE, measure, opacityOf } from "./pack-avatars.ts";

describe("the avatar masters", () => {
  for (const kind of AVATAR_KINDS) {
    const file = path.join(AVATARS_DIR, `${kind}.png`);

    it(`${kind} is packed at ${MASTER_SIDE} px, white, with its mist in the alpha channel`, async () => {
      const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect(Math.max(info.width, info.height)).toBe(MASTER_SIDE);
      let color = 0;
      // Where the picture is visible its colour is white; under a faint alpha the encoder may round the colour away.
      for (let i = 0; i < data.length; i += 4) if ((data[i + 3] ?? 0) > 128 && Math.min(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0) < 250) color += 1;
      expect(color).toBe(0);
    });

    it(`${kind} has the record its file measures to (run pnpm assets avatars after a master changes)`, async () => {
      expect(await measure(file, kind)).toEqual(AVATAR_FRAMES[kind]);
    });

    it(`${kind} has its opening and strip inside the master`, () => {
      const { opening, strip } = AVATAR_FRAMES[kind];
      expect(opening.cx - opening.w / 2).toBeGreaterThan(0);
      expect(opening.cx + opening.w / 2).toBeLessThan(1);
      expect(opening.cy - opening.h / 2).toBeGreaterThan(0);
      expect(opening.cy + opening.h / 2).toBeLessThanOrEqual(strip.y + 0.002);
      expect(strip.y).toBeLessThanOrEqual(1);
    });
  }

  it("keeps black transparent and the brightest mist opaque", () => {
    expect(opacityOf(0)).toBe(0);
    expect(opacityOf(1)).toBe(1);
    expect(opacityOf(0.5)).toBeGreaterThan(0.5);
  });
});
