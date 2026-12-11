// The feats' baked pictures and the map of their files (docs/design-system-feats.md, The picture and its seat). On the Dark theme a picture has no seat but a bone edge (a thin pale line on its own outline, a faint
// pale halo, a soft dark shadow), baked because a Feats row lives in a FlashList, where nothing is filtered (docs/design-system.md, Performance), on a canvas padded so the halo and shadow are not cut:
// `assets/images/feats/edge/<id>.png` from `assets/images/feats/<id>.png`. A feat not earned is drawn in a cell from its grey file, `assets/images/feats/grey/<id>.png`: the picture in greys, darkened and smaller,
// baked for the same reason (no `filter` in a FlashList row); a seal is never drawn grey, so it has none. The map `src/screens/feats/files.generated.ts` names every file for the
// screens' static `require`s (Metro needs literal paths). All are committed; `pnpm assets feats-baked` writes them again, and a test (pack-feats.test.ts) fails when one is missing or stale.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { bytes, isDirectRun, runScript, type Log } from "../log.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const FEATS_DIR = path.join(ROOT, "assets", "images", "feats");
export const EDGE_DIR = path.join(FEATS_DIR, "edge");
export const GREY_DIR = path.join(FEATS_DIR, "grey");
export const FILES_MODULE = path.join(ROOT, "src", "screens", "feats", "files.generated.ts");

/** The ids of the pictures in the feats folder: every feat's id and each printed list's `seal-*`, sorted. */
export function pictureIds(dir: string = FEATS_DIR): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".png"))
    .map((file) => file.slice(0, -".png".length))
    .sort();
}

/** The padding, in pixels, round a picture `width` wide on the edge canvas: a sixth of it a side, which holds the shadow's reach (the canvas is 4/3 as wide). */
export const edgePad = (width: number): number => Math.round(width / 6);
/** The bone of the edge line and halo. */
export const EDGE_BONE = { r: 0xe6, g: 0xdc, b: 0xc4 } as const;

/** One soft layer: `colour` at the alpha channel of `alpha` blurred by `sigma`, shifted down `dy` pixels, scaled by `gain` (clamped). */
async function layer(alpha: Buffer, width: number, height: number, colour: { r: number; g: number; b: number }, opts: { sigma: number; gain: number; dy?: number }): Promise<Buffer> {
  let plane = sharp(alpha, { raw: { width, height, channels: 1 } });
  if (opts.dy) plane = sharp(await plane.extend({ top: opts.dy }).extract({ left: 0, top: 0, width, height }).toColourspace("b-w").raw().toBuffer(), { raw: { width, height, channels: 1 } });
  const soft = await plane.blur(opts.sigma).linear(opts.gain, 0).toColourspace("b-w").raw().toBuffer();
  return sharp({ create: { width, height, channels: 3, background: colour } })
    .joinChannel(soft, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();
}

/**
 * The bone-edged picture of a file or a picture: it on a canvas padded by `edgePad`, over a soft dark shadow (down and blurred), a faint pale halo and a thin pale line that follows its own alpha, so the chips and
 * cracks of its outline still show (user instruction, 2026-12-10). The sizes are those of the prototype's CSS for an 84 pt picture, in pixels of a 384 px one.
 */
export async function edgePicture(input: string | Buffer): Promise<Buffer> {
  const meta = await sharp(input).metadata();
  const [w, h] = [meta.width ?? 0, meta.height ?? 0];
  const pad = edgePad(w);
  const [width, height] = [w + 2 * pad, h + 2 * pad];
  const picture = await sharp(input).ensureAlpha().extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const alpha = await sharp(picture).extractChannel(3).raw().toBuffer();
  const k = w / 384;
  const shadow = await layer(alpha, width, height, { r: 0, g: 0, b: 0 }, { sigma: 18 * k, gain: 0.7, dy: Math.round(27 * k) });
  const halo = await layer(alpha, width, height, EDGE_BONE, { sigma: 11 * k, gain: 0.35 });
  const line = await layer(alpha, width, height, EDGE_BONE, { sigma: 1.6 * k, gain: 2.5 });
  return sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: shadow }, { input: halo }, { input: line }, { input: picture }])
    .png({ palette: true, colours: 256, effort: 10, dither: 1 })
    .toBuffer();
}

/** The width of a grey file. An empty seat draws its picture at 70% of the seat: 64 pt on a phone (192 px on a 3x screen) and up to 84 pt in an expanded window, where a 2x screen needs 168 px. */
export const GREY_WIDTH = 192;
/** The factor on a grey file's luminance: below 1, so a grey picture is darker than the picture's own greys. */
export const GREY_BRIGHTNESS = 0.6;

/** The ids that have a grey file: every feat, not the seals. */
export const greyIds = (ids: readonly string[]): string[] => ids.filter((id) => !id.startsWith("seal-"));

/** The grey picture of a feat not earned (docs/design-system-feats.md, Earned and not earned): its luminance at `GREY_BRIGHTNESS`, its alpha kept, `GREY_WIDTH` wide, an 8-bit palette. */
export async function greyPicture(input: string | Buffer): Promise<Buffer> {
  const { data, info } = await sharp(input).ensureAlpha().resize({ width: GREY_WIDTH, kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let at = 0; at < data.length; at += 4) {
    // Rec. 709 luminance, darkened.
    const y = Math.round((0.2126 * (data[at] ?? 0) + 0.7152 * (data[at + 1] ?? 0) + 0.0722 * (data[at + 2] ?? 0)) * GREY_BRIGHTNESS);
    out[at] = y;
    out[at + 1] = y;
    out[at + 2] = y;
    out[at + 3] = data[at + 3] ?? 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ palette: true, colours: 64, effort: 10, dither: 0.5 }).toBuffer();
}

/** The text of the map module for these ids, one require for each plain and bone-edged file and for each feat's grey file. */
export function filesModule(ids: readonly string[]): string {
  const rows = (folder: string, of: readonly string[] = ids) => of.map((id) => `  "${id}": require("../../../assets/images/feats/${folder}${id}.png") as number,`).join("\n");
  return `// Written by pnpm assets feats-baked (scripts/build/pack-feats.ts). Do not edit.
// The asset of each feat's picture, plain, with a bone edge and in greys, for expo-image. Imported by components only: Node tests read the folder.
export const FEAT_FILES: Readonly<Record<string, number>> = {
${rows("")}
};

// The bone-edged pictures of the Dark theme (no seat).
export const FEAT_EDGE_FILES: Readonly<Record<string, number>> = {
${rows("edge/")}
};

// The grey pictures of a feat not earned, in its empty seat.
export const FEAT_GREY_FILES: Readonly<Record<string, number>> = {
${rows("grey/", greyIds(ids))}
};
`;
}

export async function packFeats(log: Log, dir: string = FEATS_DIR, module: string = FILES_MODULE, edge: string = EDGE_DIR, grey: string = GREY_DIR): Promise<number> {
  if (!existsSync(dir)) throw new Error(`No feat pictures at ${dir}`);
  mkdirSync(edge, { recursive: true });
  mkdirSync(grey, { recursive: true });
  const ids = pictureIds(dir);
  let total = 0;
  let greys = 0;
  for (const id of ids) {
    const data = await edgePicture(path.join(dir, `${id}.png`));
    writeFileSync(path.join(edge, `${id}.png`), data);
    total += data.length;
  }
  for (const id of greyIds(ids)) {
    const flat = await greyPicture(path.join(dir, `${id}.png`));
    writeFileSync(path.join(grey, `${id}.png`), flat);
    greys += flat.length;
  }
  writeFileSync(module, filesModule(ids));
  log.info(`${ids.length} pictures baked with a bone edge, ${bytes(total)}, and ${greyIds(ids).length} in greys, ${bytes(greys)}`);
  return ids.length;
}

if (isDirectRun(import.meta.url)) {
  void runScript("pack-feats", async (log) => {
    await packFeats(log);
  });
}
