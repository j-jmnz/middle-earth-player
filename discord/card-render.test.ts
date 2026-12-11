// The bot's card, drawn for real by resvg's WebAssembly build from the shared layout (card-render.ts). Set CARD_OUT to a folder to keep the Dark and the Light card's PNG for a look.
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

  it("draws the Dark and the Light post as PNGs of the canvas's size, with the ground and the badge, and differently", async () => {
    const drawn: Uint8Array[] = [];
    for (const look of ["dark", "light"] as const) {
      const started = performance.now();
      const png = await renderCard(FEAT, look, "post", assets);
      const took = performance.now() - started;
      expect([...png.slice(0, 8)]).toEqual(SIGNATURE);
      expect(size(png)).toEqual(CARD_SIZES.post);
      // The ground is a photograph, so a card that drew it is far larger than flat shapes and text.
      expect(png.byteLength).toBeGreaterThan(100_000);
      expect(took).toBeLessThan(10_000);
      drawn.push(png);
      // CARD_OUT is a folder: each look's card is written there for a look.
      if (process.env.CARD_OUT) {
        mkdirSync(process.env.CARD_OUT, { recursive: true });
        writeFileSync(path.join(process.env.CARD_OUT, `bot-${look}-post.png`), png);
        console.info(`${look} post draw: ${Math.round(took)} ms`);
      }
    }
    expect(Buffer.compare(Buffer.from(drawn[0]!), Buffer.from(drawn[1]!))).not.toBe(0);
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
