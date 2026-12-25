import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { luminance } from "../../src/screens/kit/colour-math.ts";
import { palettes } from "../../src/screens/kit/palette.js";
import { glyphRange, type Raw } from "../../src/screens/art/picture-measure.ts";
import { MAT_TONES, matFile, PLAYMATS, type MatTone, type Playmat } from "../../src/ui/playmats/playmats.ts";
import { hexBytes } from "../../src/ui/tokens.ts";
import { mirrorFromEnv, mirrorReader } from "../data/mirror/client.ts";
import { DATA_DIR, PLAYMAT_CACHE_DIR, PLAYMAT_PACK_DIR } from "../data/paths.ts";
import { fetchAtPin, fetchBytesRetrying, RETRY_WAITS_MS, sha256, type SourceFile, type SourceRecord } from "../data/sources/fetch.ts";
import { PLAYMAT_SOURCE, playmatCachePath, playmatPin } from "../data/sources/playmats.ts";
import { bytes, isDirectRun, runPack, type Log } from "../log.ts";

// Packs the official playmats that `pnpm data sync playmats` pinned into assets/playmats, two files a mat (docs/design-system.md, Backdrops, Playmats). Words stand on the table's bare
// background (the phase rail, the dials), so each picture is graded here and drawn as it is: laid on the theme's ground at the most strength that keeps every text colour of the
// theme at 4.5:1 over the picture's brightest glyph-wide patch (the dark tone) or its darkest (Rivendell's). A mat found in neither the cache, the mirror nor its source is left out
// with a warning, and Settings does not offer it.

/** The least contrast a word keeps over the picture, with a hair of room for the encoder's rounding. */
export const MAT_CONTRAST = 4.5;
const ROOM = 1.03;
// How each tone is written: the dark one lossless, because so few levels of light are left in it that a lossy encoder turns its browns green.
const ENCODING: Readonly<Record<MatTone, { lossless: true } | { quality: number; smartSubsample: true }>> = { dark: { lossless: true }, light: { quality: 94, smartSubsample: true } };
// The search for the strength reads a copy this many times smaller, where a glyph's patch is as wide a share of the picture.
const SEARCH_SHRINK = 4;

/** The part of a mat that is drawn, in fractions of the mat: inside its rounded corners and above the publisher's marks at its foot; of the Fellowship mat, the map under its card slots. */
export const CUTS: Readonly<Record<Playmat, { left: number; top: number; right: number; bottom: number }>> = {
  fellowship: { left: 0.015, top: 0.345, right: 0.985, bottom: 0.935 },
  hobbit: { left: 0.012, top: 0.02, right: 0.988, bottom: 0.875 },
  "flame-of-the-west": { left: 0.012, top: 0.02, right: 0.988, bottom: 0.875 },
  "black-riders": { left: 0.012, top: 0.02, right: 0.988, bottom: 0.875 },
  "on-the-doorstep": { left: 0.012, top: 0.02, right: 0.988, bottom: 0.875 },
};

// The ground each tone fades into: Ringwraith's night, and the lit middle of Rivendell's page (lightScenes, backdrop-scenes.ts).
const GROUND: Readonly<Record<MatTone, string>> = { dark: palettes.dark.night, light: "#F2EBDC" };

/** The text colours of the themes a tone is drawn in. */
export function wordColours(tone: MatTone): string[] {
  const themes = tone === "dark" ? [palettes.dark, palettes.mordor] : [palettes.light];
  return themes.flatMap(({ bone, muted, moon, faint, accent, danger }) => [bone, muted, moon, faint, accent, danger]);
}

/** The luminance the tone's picture must keep to: at most this on the dark tone, at least this on the light one. */
export function luminanceLimit(tone: MatTone): number {
  const words = wordColours(tone).map(luminance);
  return tone === "dark" ? (Math.min(...words) + 0.05) / MAT_CONTRAST - 0.05 : MAT_CONTRAST * (Math.max(...words) + 0.05) - 0.05;
}

/** Whether every text colour of the tone reads on every part of the picture. */
export function readable(raw: Raw, tone: MatTone, room = 1): boolean {
  const { darkest, brightest } = glyphRange(raw);
  const limit = luminanceLimit(tone);
  return tone === "dark" ? brightest * room <= limit : darkest >= limit * room;
}

/** The mat's box in a product photo: the rows and columns that are mostly not white. */
export function matBox({ data, width, height }: Raw): { left: number; top: number; width: number; height: number } {
  const inked = (x: number, y: number) => Math.min(data[(y * width + x) * 3] ?? 255, data[(y * width + x) * 3 + 1] ?? 255, data[(y * width + x) * 3 + 2] ?? 255) < 245;
  const share = (count: number, at: (i: number) => boolean) => {
    let n = 0;
    for (let i = 0; i < count; i++) if (at(i)) n++;
    return n / count;
  };
  const rows = Array.from({ length: height }, (_, y) => share(width, (x) => inked(x, y)) > 0.5);
  const columns = Array.from({ length: width }, (_, x) => share(height, (y) => inked(x, y)) > 0.3);
  const [top, bottom, left, right] = [rows.indexOf(true), rows.lastIndexOf(true), columns.indexOf(true), columns.lastIndexOf(true)];
  if (top < 0 || left < 0) throw new Error("the photo shows no mat");
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

// The strength each pixel's light is redrawn to before it is laid on the ground (0 to 1, from its brightness `y` between the picture's own `low` and `high`): on the dark tone the
// middle is lifted, so the figures show under a sky that sets the limit; on the light one the shadows are, so they are not one flat grey. Both start at `low`, so the lines of a map
// on pale parchment stand out as far as a painting's shadows do.
function toned(y: number, low: number, high: number, tone: MatTone): number {
  const n = Math.min(1, Math.max(0, (y - low) / Math.max(1e-6, high - low)));
  if (tone === "dark") return 0.06 + 0.94 * (n / (n + 0.35)) * 1.35;
  return 0.15 + 0.85 * n ** 0.7;
}

// Every SEARCH_SHRINK-th block of pixels averaged into one.
function shrunk({ data, width, height }: Raw): Raw {
  const n = SEARCH_SHRINK;
  const [w, h] = [Math.floor(width / n), Math.floor(height / n)];
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) sum += data[((y * n + dy) * width + x * n + dx) * 3 + c] ?? 0;
        out[(y * w + x) * 3 + c] = Math.round(sum / (n * n));
      }
    }
  }
  return { data: out, width: w, height: h };
}

// The picture redrawn in the tone's curve at full strength, before it is laid on the ground.
function redrawn(raw: Raw, tone: MatTone): Raw {
  const { data, width, height } = raw;
  const count = width * height;
  const light = new Float64Array(count);
  for (let i = 0; i < count; i++) light[i] = (0.3 * (data[i * 3] ?? 0) + 0.59 * (data[i * 3 + 1] ?? 0) + 0.11 * (data[i * 3 + 2] ?? 0)) / 255;
  const sorted = Float64Array.from(light).sort();
  const low = sorted[Math.floor(count * 0.01)] ?? 0;
  const high = Math.max(1e-6, sorted[Math.floor(count * 0.99)] ?? 1);
  const lit = Buffer.alloc(count * 3);
  for (let i = 0; i < count; i++) {
    const y = light[i] ?? 0;
    const gain = toned(y, low, high, tone) / Math.max(y, 0.02);
    for (let c = 0; c < 3; c++) lit[i * 3 + c] = Math.min(255, Math.round((data[i * 3 + c] ?? 0) * gain));
  }
  return { data: lit, width, height };
}

function laid({ data, width, height }: Raw, tone: MatTone, strength: number): Raw {
  const ground = hexBytes(GROUND[tone]);
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.round((ground[i % 3] ?? 0) * (1 - strength) + (data[i] ?? 0) * strength);
  return { data: out, width, height };
}

/** The picture in a tone, laid on the tone's ground at the most strength that keeps the words readable. */
export function grade(raw: Raw, tone: MatTone): Raw {
  const lit = redrawn(raw, tone);
  const small = shrunk(lit);
  let [held, over] = [0, 1];
  for (let step = 0; step < 10; step++) {
    const middle = (held + over) / 2;
    if (readable(laid(small, tone, middle), tone, ROOM)) held = middle;
    else over = middle;
  }
  // The full picture decides: the small copy's patches fall on other pixels.
  for (let strength = held; strength > 0.01; strength *= 0.97) {
    const full = laid(lit, tone, strength);
    if (readable(full, tone, ROOM)) return full;
  }
  return laid(lit, tone, 0);
}

async function rawOf(image: ReturnType<typeof sharp>): Promise<Raw> {
  const { data, info } = await image.removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** A mat's product photo as its packed files, by tone. */
export async function packedMat(mat: Playmat, photo: Uint8Array): Promise<Record<MatTone, Buffer>> {
  const box = matBox(await rawOf(sharp(photo)));
  const cut = CUTS[mat];
  const left = Math.round(box.left + box.width * cut.left);
  const top = Math.round(box.top + box.height * cut.top);
  const picture = await rawOf(sharp(photo).extract({ left, top, width: Math.round(box.width * (cut.right - cut.left)), height: Math.round(box.height * (cut.bottom - cut.top)) }));
  const packed = {} as Record<MatTone, Buffer>;
  for (const tone of MAT_TONES) {
    const { data, width, height } = grade(picture, tone);
    const file = await sharp(data, { raw: { width, height, channels: 3 } }).webp(ENCODING[tone]).toBuffer();
    // The encoder may move a patch: the file itself is held to the limit.
    if (!readable(await rawOf(sharp(file)), tone)) throw new Error(`${mat}: the ${tone} picture is not readable under the table's words after encoding`);
    packed[tone] = file;
  }
  return packed;
}

export type PackPlaymatsOptions = {
  sourcesPath: string;
  cacheDir: string;
  outDir: string;
  mirror?: (hash: string) => Promise<Uint8Array | null>;
  get?: (url: string) => Promise<Uint8Array>;
  waits?: readonly number[];
};

// A pinned photo: the cache when it holds the pin, else the mirror, else the source. Null when none of them has it.
async function photoOf(mat: Playmat, pin: SourceFile, options: PackPlaymatsOptions, log: Log): Promise<Uint8Array | null> {
  const cached = playmatCachePath(mat, options.cacheDir);
  if (existsSync(cached)) {
    const body = new Uint8Array(readFileSync(cached));
    if (sha256(body) === pin.sha256) return body;
  }
  let body = (await options.mirror?.(pin.sha256)) ?? null;
  if (!body) {
    try {
      const fetched = await fetchAtPin(pin.url, pin.sha256, options.get ?? ((url) => fetchBytesRetrying(url, 60_000, log)), log, options.waits ?? RETRY_WAITS_MS);
      if (fetched.hash === pin.sha256) body = fetched.body;
      else log.warn(`${pin.url} has sha256 ${fetched.hash}, pinned ${pin.sha256}`);
    } catch (error) {
      log.warn(error instanceof Error ? error.message : String(error));
    }
  }
  if (!body) return null;
  mkdirSync(options.cacheDir, { recursive: true });
  writeFileSync(cached, body);
  return body;
}

/** Packs every pinned mat into `outDir` in both tones, and removes any other file there but `.gitkeep`. Returns the mats packed. */
export async function packPlaymats(options: PackPlaymatsOptions, log: Log): Promise<Playmat[]> {
  const { sources } = JSON.parse(readFileSync(options.sourcesPath, "utf8")) as { sources: Record<string, SourceRecord> };
  const pins = sources[PLAYMAT_SOURCE]?.files ?? [];
  mkdirSync(options.outDir, { recursive: true });
  const keep = new Set([".gitkeep"]);
  const done: Playmat[] = [];
  let total = 0;
  for (const mat of PLAYMATS) {
    const pin = pins.find((file) => file.path === playmatPin(mat));
    const photo = pin ? await photoOf(mat, pin, options, log) : null;
    if (!photo) continue;
    const packed = await packedMat(mat, photo);
    for (const tone of MAT_TONES) {
      const name = `${matFile(mat, tone)}.webp`;
      writeFileSync(path.join(options.outDir, name), packed[tone]);
      keep.add(name);
      total += packed[tone].length;
    }
    done.push(mat);
  }
  for (const file of readdirSync(options.outDir)) if (!keep.has(file)) rmSync(path.join(options.outDir, file), { recursive: true, force: true });
  const missing = PLAYMATS.filter((mat) => !done.includes(mat));
  if (missing.length > 0) log.warn(`no picture for ${missing.join(", ")}, so this bundle does not offer ${missing.length === 1 ? "it" : "them"}`);
  if (done.length > 0) log.notice(`packed ${done.length} playmats (${bytes(total)}) into ${options.outDir}; restart Metro with --clear to bundle them`);
  return done;
}

if (isDirectRun(import.meta.url)) {
  runPack("pack-playmats", "playmats not packed, so this bundle offers none", async (log) => {
    await packPlaymats({ sourcesPath: path.join(DATA_DIR, "sources.json"), cacheDir: PLAYMAT_CACHE_DIR, outDir: PLAYMAT_PACK_DIR, mirror: mirrorReader(mirrorFromEnv(), log) }, log);
  });
}
