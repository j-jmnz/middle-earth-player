// The bot's card, drawn for real by resvg's WebAssembly build from the shared layout (card-render.ts). Set CARD_OUT to a file path to keep the first card's PNG for a look.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { CARD_SIZES } from "../src/campaign/feats/share/layout.ts";
import { FEAT, FEAT_NO_GAME, PRINTED, TWO_SEATS } from "../src/campaign/feats/share/samples.ts";
import { renderCard } from "./card-render.ts";
import { fileAssets } from "./card-test-assets.ts";

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const size = (png: Uint8Array) => ({ width: new DataView(png.buffer, png.byteOffset).getUint32(16), height: new DataView(png.buffer, png.byteOffset).getUint32(20) });

describe("renderCard", () => {
  const assets = fileAssets();

  it("draws the Dark post as a PNG of the canvas's size, with the ground and the badge", async () => {
    const started = performance.now();
    const png = await renderCard(FEAT, "dark", "post", assets);
    const took = performance.now() - started;
    expect([...png.slice(0, 8)]).toEqual(SIGNATURE);
    expect(size(png)).toEqual(CARD_SIZES.post);
    // The ground is a photograph, so a card that drew it is far larger than flat shapes and text.
    expect(png.byteLength).toBeGreaterThan(100_000);
    expect(took).toBeLessThan(10_000);
    if (process.env.CARD_OUT) {
      mkdirSync(path.dirname(process.env.CARD_OUT), { recursive: true });
      writeFileSync(process.env.CARD_OUT, png);
    }
  }, 30_000);

  it("draws a card with two seats, a printed achievement with its seal and a feat of many games", async () => {
    for (const fields of [TWO_SEATS, PRINTED, FEAT_NO_GAME]) {
      const png = await renderCard(fields, "dark", "post", assets);
      expect(size(png)).toEqual(CARD_SIZES.post);
    }
  }, 30_000);

  it("draws a printed achievement whose seal file is missing with the campaign seal", async () => {
    const withoutSeal = { ...assets, badge: (key: string) => (key === "seal-hobbit" ? null : assets.badge(key)) };
    const png = await renderCard(PRINTED, "dark", "post", withoutSeal);
    const plain = await renderCard(PRINTED, "dark", "post", { ...assets, badge: () => null });
    expect(png.byteLength).toBeGreaterThan(plain.byteLength);
  }, 30_000);
});
