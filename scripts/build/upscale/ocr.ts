import { mkdirSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";

import { SPANISH_DATA_FILE, pinnedTool, type ToolSources } from "../../data/sources/upscale.ts";
import type { Log } from "../../log.ts";
import { bandPixels, type Band } from "./title.ts";

// Reads a card's title band with tesseract.js on the pinned Spanish data (docs/development.md, Fan-made pictures in a build). The worker runs from node_modules' own core and worker script and loads the data
// from the cache folder (`langPath`, uncompressed, no download and no cache write elsewhere), so the step makes no request the pins do not name.

export type TitleReader = { read(image: Uint8Array, width: number, height: number, band: Band): Promise<string[]>; close(): Promise<void> };

const BAND_HEIGHT = 60;

/** The grey levels that turn the band black and white before one reading (0: none). A banner's patchy grey reads only after one, and which level suits it depends on the art, so a band is read at each. */
export const THRESHOLDS: readonly number[] = [0, 70, 100];

/** The crop of `band` from an image, turned upright, scaled to a fixed height and (with a threshold) black and white, as grey PNG bytes for the OCR. */
export async function bandImage(image: Uint8Array, width: number, height: number, band: Band, threshold = 0): Promise<Uint8Array> {
  const cut = await sharp(image).extract(bandPixels(band, width, height)).png().toBuffer();
  const upright = band.turn ? await sharp(cut).rotate(band.turn).png().toBuffer() : cut;
  const meta = await sharp(upright).metadata();
  const scale = BAND_HEIGHT / (meta.height ?? BAND_HEIGHT);
  return new Uint8Array(await sharp(upright).resize({ height: BAND_HEIGHT, width: Math.round((meta.width ?? 1) * scale) }).greyscale().normalise().threshold(threshold > 0 ? threshold : undefined).extend({ top: 12, bottom: 12, left: 12, right: 12, background: "#ffffff" }).png().toBuffer());
}

export async function openTitleReader(log: Pick<Log, "info" | "warn" | "debug">, sources: ToolSources = {}): Promise<TitleReader> {
  const data = await pinnedTool(SPANISH_DATA_FILE, log, sources);
  const dir = path.dirname(data);
  mkdirSync(dir, { recursive: true });
  const worker: Worker = await createWorker("spa", OEM.DEFAULT, { langPath: dir, gzip: false, cacheMethod: "none" });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, preserve_interword_spaces: "1" });
  return {
    async read(image, width, height, band) {
      const reads: string[] = [];
      for (const threshold of THRESHOLDS) {
        const { data: result } = await worker.recognize(Buffer.from(await bandImage(image, width, height, band, threshold)));
        reads.push(result.text.replace(/\s+/g, " ").trim());
      }
      return reads;
    },
    close: async () => void (await worker.terminate()),
  };
}
