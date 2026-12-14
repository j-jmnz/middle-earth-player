// The four avatar frames (docs/plans/avatar-table-view.md, The frames and their tints): a 2 x 2 sheet of pale mist and metal on black
// (hero, ally, enemy, location; generated with Higgsfield) is cut into four masters in which brightness became opacity and the colour is
// white, so a theme's tint decides the hue (src/play/canvas/avatars/avatar-tints.native.ts). Each master is trimmed to its mist and packed at 256 px on
// the long side into assets/images/avatars/<kind>.png. The script also measures each master's opening and strip anchor and writes them to
// src/ui/art/avatar-frames.ts, with a hash of each master's pixels that a test holds the file to.
//   pnpm assets avatars --from <sheet.png>      cuts, packs, measures and writes the record
//   pnpm assets avatars                         measures the packed masters again and writes the record
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { AVATAR_KINDS, type AvatarKind } from "../../src/ui/art/avatar-frames.ts";
import { isDirectRun, runScript, type Log } from "../log.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const AVATARS_DIR = path.join(ROOT, "assets", "images", "avatars");
export const FRAMES_MODULE = path.join(ROOT, "src", "ui", "art", "avatar-frames.ts");

/** The long side of a packed master, in pixels. */
export const MASTER_SIDE = 256;
// The quadrant of the sheet each kind is in: left to right, top to bottom.
const QUADRANT: Record<AvatarKind, number> = { hero: 0, ally: 1, enemy: 2, location: 3 };
// A pixel more opaque than TRIM_ALPHA counts as mist when the margin is trimmed, and one over WALL_ALPHA as band when the opening is found.
const TRIM_ALPHA = 0.08;
const WALL_ALPHA = 0.3;

/** The opacity of a sheet pixel of brightness `max` (0..1): the mock-up's curve, which keeps the mist's soft edge and drops the black's noise. */
export function opacityOf(max: number): number {
  return Math.min(1, Math.max(0, (max - 0.03) * 1.6)) ** 0.85;
}

export type Alpha = { data: Float32Array; w: number; h: number };

/** The opacity plane of one quadrant of a sheet (RGB, `side` pixels square), trimmed to the mist. */
export function cutQuadrant(rgb: Uint8Array, side: number, index: number): Alpha {
  const half = side / 2;
  const [x0, y0] = [(index % 2) * half, Math.floor(index / 2) * half];
  const plane = new Float32Array(half * half);
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const at = ((y0 + y) * side + x0 + x) * 3;
      plane[y * half + x] = opacityOf(Math.max(rgb[at] ?? 0, rgb[at + 1] ?? 0, rgb[at + 2] ?? 0) / 255);
    }
  }
  let [minX, minY, maxX, maxY] = [half, half, -1, -1];
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      if ((plane[y * half + x] ?? 0) <= TRIM_ALPHA) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) throw new Error(`quadrant ${index} holds no mist`);
  const [w, h] = [maxX - minX + 1, maxY - minY + 1];
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = plane[(minY + y) * half + minX + x] ?? 0;
  return { data, w, h };
}

/** A white master of `alpha` at `MASTER_SIDE` on its long side, as PNG bytes. */
export async function masterOf(alpha: Alpha): Promise<Buffer> {
  const rgba = Buffer.alloc(alpha.w * alpha.h * 4, 255);
  for (let i = 0; i < alpha.data.length; i++) rgba[i * 4 + 3] = Math.round((alpha.data[i] ?? 0) * 255);
  return sharp(rgba, { raw: { width: alpha.w, height: alpha.h, channels: 4 } })
    .resize({ width: alpha.w >= alpha.h ? MASTER_SIDE : undefined, height: alpha.h > alpha.w ? MASTER_SIDE : undefined, kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export type Opening = { shape: "round" | "arch"; cx: number; cy: number; w: number; h: number };
export type FrameRecord = { w: number; h: number; hash: string; opening: Opening; strip: { x: number; y: number } };

/** The pixels of a packed master: the alpha plane (0..1) and its size. */
export async function readMaster(file: string): Promise<{ alpha: Float32Array; w: number; h: number; hash: string }> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = new Float32Array(info.width * info.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = (data[i * 4 + 3] ?? 0) / 255;
  return { alpha, w: info.width, h: info.height, hash: createHash("sha256").update(data).digest("hex").slice(0, 16) };
}

// The empty region the band encloses: a flood fill over pixels under WALL_ALPHA from the pixel nearest the middle that is empty, in four
// directions. A band with a gap would let it out to the margin, which fails the run.
function openingOf(alpha: Float32Array, w: number, h: number, kind: AvatarKind, wall: number): { minX: number; maxX: number; minY: number; maxY: number } | null {
  let seed = -1;
  let best = Infinity;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((alpha[y * w + x] ?? 0) >= wall) continue;
      const d = (x - w / 2) ** 2 + (y - h / 2) ** 2;
      if (d < best) [best, seed] = [d, y * w + x];
    }
  }
  const seen = new Uint8Array(w * h);
  const stack = [seed];
  seen[seed] = 1;
  const box = { minX: w, maxX: 0, minY: h, maxY: 0 };
  while (stack.length > 0) {
    const at = stack.pop() ?? 0;
    const [x, y] = [at % w, Math.floor(at / w)];
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return null;
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
    for (const next of [at - 1, at + 1, at - w, at + w]) {
      if (seen[next] || (alpha[next] ?? 0) >= wall) continue;
      seen[next] = 1;
      stack.push(next);
    }
  }
  return box;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** What a master's record holds, measured from its file: its size, a hash of its pixels, its opening and its strip anchor, as fractions of the master. */
export async function measure(file: string, kind: AvatarKind): Promise<FrameRecord> {
  const { alpha, w, h, hash } = await readMaster(file);
  // A thin band with torn mist can leak at the usual wall: the wall is lowered until the band holds.
  let box: ReturnType<typeof openingOf> = null;
  for (const wall of [WALL_ALPHA, 0.2, 0.12]) {
    box = openingOf(alpha, w, h, kind, wall);
    if (box) break;
  }
  if (!box) throw new Error(`the ${kind} master's band is open: the opening reaches its margin`);
  // The flood stops one pixel short of the band: the opening is the box it filled.
  const [ow, oh] = [box.maxX - box.minX + 1, box.maxY - box.minY + 1];
  const cxPx = (box.minX + box.maxX + 1) / 2;
  // The strip hangs from the band's lower edge under the opening's middle: the first row below the opening that is no longer band.
  let y = box.maxY + 1;
  const column = Math.round(cxPx);
  while (y < h - 1 && (alpha[y * w + column] ?? 0) >= WALL_ALPHA) y++;
  return {
    w,
    h,
    hash,
    opening: { shape: kind === "location" ? "arch" : "round", cx: round3(cxPx / w), cy: round3((box.minY + box.maxY + 1) / 2 / h), w: round3(ow / w), h: round3(oh / h) },
    strip: { x: round3(cxPx / w), y: round3(y / h) },
  };
}

/** The text of src/ui/art/avatar-frames.ts: the types and helpers stay as written in `head`, the table is the records. */
export function frameModule(records: Record<AvatarKind, FrameRecord>, head: string): string {
  const rows = AVATAR_KINDS.map((kind) => {
    const r = records[kind];
    const o = r.opening;
    return `  ${kind}: { w: ${r.w}, h: ${r.h}, hash: "${r.hash}", opening: { shape: "${o.shape}", cx: ${o.cx}, cy: ${o.cy}, w: ${o.w}, h: ${o.h} }, strip: { x: ${r.strip.x}, y: ${r.strip.y} } },`;
  });
  return `${head}\n\nexport const AVATAR_FRAMES: Readonly<Record<AvatarKind, AvatarFrame>> = {\n${rows.join("\n")}\n};\n`;
}

const MARKER = "export const AVATAR_FRAMES";

export async function packAvatars(log: Log, from: string | undefined, dir: string = AVATARS_DIR, module: string = FRAMES_MODULE): Promise<void> {
  mkdirSync(dir, { recursive: true });
  if (from) {
    const { data, info } = await sharp(from).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== info.height || info.width % 2 !== 0) throw new Error(`${from} is ${info.width} x ${info.height}: the sheet is a square of 2 x 2 frames`);
    for (const kind of AVATAR_KINDS) {
      const png = await masterOf(cutQuadrant(data, info.width, QUADRANT[kind]));
      writeFileSync(path.join(dir, `${kind}.png`), png);
      log.info(`${kind}: ${png.length} bytes`);
    }
  }
  const records = {} as Record<AvatarKind, FrameRecord>;
  for (const kind of AVATAR_KINDS) {
    records[kind] = await measure(path.join(dir, `${kind}.png`), kind);
    log.info(`${kind}: ${JSON.stringify(records[kind])}`);
  }
  const { readFileSync } = await import("node:fs");
  const held = readFileSync(module, "utf8");
  const head = held.slice(0, held.indexOf(MARKER)).trimEnd();
  writeFileSync(module, frameModule(records, head));
}

if (isDirectRun(import.meta.url)) {
  void runScript("pack-avatars", async (log) => {
    const at = process.argv.indexOf("--from");
    await packAvatars(log, at >= 0 ? process.argv[at + 1] : undefined);
  });
}
