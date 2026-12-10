// The feats' grey pictures and the map of their files (docs/design-system-feats.md, The picture and its seat). A feat not earned shows its picture in luminance grey, baked here because a Feats row lives in a
// FlashList, where nothing is filtered (docs/design-system.md, Performance): each `assets/images/feats/<id>.png` is written to `assets/images/feats/locked/<id>.png` with Rec. 709 weights on the sRGB values,
// its alpha kept, the same size, as an 8-bit palette PNG. The map `src/screens/feats/files.generated.ts` names every earned and grey file for the screens' static `require`s (Metro needs literal paths).
// Both are committed; `pnpm assets feats-locked` writes them again, and a test (pack-feats.test.ts) fails when one is missing or stale.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { bytes, isDirectRun, runScript, type Log } from "../log.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const FEATS_DIR = path.join(ROOT, "assets", "images", "feats");
export const LOCKED_DIR = path.join(FEATS_DIR, "locked");
export const FILES_MODULE = path.join(ROOT, "src", "screens", "feats", "files.generated.ts");

/** The ids of the pictures in the feats folder: every feat's id and each printed list's `seal-*`, sorted. */
export function pictureIds(dir: string = FEATS_DIR): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".png"))
    .map((file) => file.slice(0, -".png".length))
    .sort();
}

/** One pixel's luminance with Rec. 709 weights on the sRGB values. */
export const grey = (red: number, green: number, blue: number): number => Math.round(0.2126 * red + 0.7152 * green + 0.0722 * blue);

/** The grey picture of a file: the same size, each pixel's colour its luminance, its alpha kept. */
export async function greyPicture(file: string): Promise<Buffer> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  for (let at = 0; at < out.length; at += 4) {
    const value = grey(out[at] ?? 0, out[at + 1] ?? 0, out[at + 2] ?? 0);
    out[at] = value;
    out[at + 1] = value;
    out[at + 2] = value;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ palette: true, colours: 256, effort: 10 })
    .toBuffer();
}

/** The text of the map module for these ids, one require for each earned and each grey file. */
export function filesModule(ids: readonly string[]): string {
  const rows = (folder: string) => ids.map((id) => `  "${id}": require("../../../assets/images/feats/${folder}${id}.png") as number,`).join("\n");
  return `// Written by pnpm assets feats-locked (scripts/build/pack-feats.ts). Do not edit.
// The asset of each feat's picture, earned and in grey, for expo-image. Imported by components only: Node tests read the folder.
export const FEAT_FILES: Readonly<Record<string, number>> = {
${rows("")}
};

export const FEAT_LOCKED_FILES: Readonly<Record<string, number>> = {
${rows("locked/")}
};
`;
}

export async function packFeats(log: Log, dir: string = FEATS_DIR, locked: string = LOCKED_DIR, module: string = FILES_MODULE): Promise<number> {
  if (!existsSync(dir)) throw new Error(`No feat pictures at ${dir}`);
  mkdirSync(locked, { recursive: true });
  const ids = pictureIds(dir);
  let total = 0;
  for (const id of ids) {
    const bytesOut = await greyPicture(path.join(dir, `${id}.png`));
    writeFileSync(path.join(locked, `${id}.png`), bytesOut);
    total += bytesOut.length;
  }
  writeFileSync(module, filesModule(ids));
  log.info(`${ids.length} grey pictures, ${bytes(total)}`);
  return ids.length;
}

if (isDirectRun(import.meta.url)) {
  void runScript("pack-feats", async (log) => {
    await packFeats(log);
  });
}
