// What the picture tests measure (backdrop-contrast.test.ts, backdrop-table.test.ts): a shipped file read to pixels, and the luminance of its brightest part. Node only (sharp);
// the app never imports it.
import path from "node:path";
import sharp from "sharp";

import { palettes } from "../kit/palette.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");

export type Raw = { data: Buffer; width: number; height: number };
/** A box of pixels: its left and top edge, and its width and height. */
export type Rect = { x: number; y: number; w: number; h: number };

export const channels = (hex: string) => [16, 8, 0].map((shift) => (Number.parseInt(hex.slice(1), 16) >> shift) & 255) as [number, number, number];

const pictures = new Map<string, Raw>();
/** A file of the repository (`assets/...`) as raw RGB, read once. */
export async function read(file: string): Promise<Raw> {
  const known = pictures.get(file);
  if (known) return known;
  const { data, info } = await sharp(path.join(ROOT, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const raw = { data, width: info.width, height: info.height };
  pictures.set(file, raw);
  return raw;
}

const linear = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
// Relative luminance of every pixel, with the scrim laid over it (the ground's own colour at `scrim`) in sRGB, as the page's View blends it.
function luminances({ data, width, height }: Raw, scrim: number): Float64Array {
  const ground = channels(palettes.mordor.night);
  const out = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = [0, 1, 2].map((c) => (data[i * 3 + c] ?? 0) * (1 - scrim) + ground[c]! * scrim) as [number, number, number];
    out[i] = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }
  return out;
}

/**
 * The brightest part: the largest mean luminance of any window a 64th of the picture's width across (about a glyph) that lies inside `rect` (the whole picture
 * when left out), by an integral image.
 */
export function brightest(raw: Raw, scrim: number, rect?: Rect): number {
  const { width, height } = raw;
  const L = luminances(raw, scrim);
  const w = Math.max(3, Math.floor(width / 64));
  const stride = width + 1;
  const sum = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += L[y * width + x]!;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1]! + row;
    }
  }
  const x0 = Math.max(0, Math.floor(rect?.x ?? 0));
  const y0 = Math.max(0, Math.floor(rect?.y ?? 0));
  const x1 = Math.min(width, Math.ceil((rect?.x ?? 0) + (rect?.w ?? width)));
  const y1 = Math.min(height, Math.ceil((rect?.y ?? 0) + (rect?.h ?? height)));
  let best = 0;
  for (let y = y0; y + w <= y1; y++) {
    for (let x = x0; x + w <= x1; x++) {
      const total = sum[(y + w) * stride + x + w]! - sum[y * stride + x + w]! - sum[(y + w) * stride + x]! + sum[y * stride + x]!;
      best = Math.max(best, total / (w * w));
    }
  }
  return best;
}
