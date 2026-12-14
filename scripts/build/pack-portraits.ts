// Writes contact sheets of the cropped portraits the Avatars look draws (docs/plans/avatar-table-view.md, The crop), to .agent/portraits
// (not committed): each cell holds the card's square and arch crop, the card with the region and the cut outlined, and a label with its
// code, type and picture source. An agent reads the sheets for a text box, a border or a cut face, then fixes the region in
// src/ui/art/portrait.ts or adds an override in src/ui/art/portrait-focus.ts.
//   pnpm assets portraits <scenario-id | pack | code,code,...> [--out <folder>]
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { portraitOf, portraitSource, type Portrait } from "../../src/ui/art/portrait.ts";
import { openDataDatabase } from "../data/query.ts";
import { DATA_DIR, PICTURE_CACHE_DIR, ROOT } from "../data/paths.ts";
import { fetchAtPin, fetchBytesRetrying, sha256 } from "../data/sources/fetch.ts";
import { loadFanMadePins } from "../webapp/fan-made-data.ts";
import type { FanMadePin } from "../webapp/fan-made-pictures.ts";
import { shrinkToMaxSide } from "./pack-scans.ts";
import { runScript, type Log } from "../log.ts";

const SCANS_DIR = path.join(ROOT, "assets", "scans");
const OUT_DIR = path.join(ROOT, ".agent", "portraits");
const SQUARE = 150;
const ARCH = { width: 120, height: 150 };
const THUMB = { width: 107, height: 150 };
const CELL = { width: SQUARE + ARCH.width + THUMB.width + 16, height: SQUARE + 34 };
const COLUMNS = 4;
const ROWS = 6;

export type PortraitCard = { code: string; name: string; type: string };

/** The cards a target names: a scenario's cards (and its Nightmare deck's), the cards of a pack, or codes separated by commas. */
export function cardsOf(target: string, dataDir = DATA_DIR): PortraitCard[] {
  const db = openDataDatabase(dataDir);
  const named = (rows: unknown) => rows as PortraitCard[];
  if (/^[0-9a-z]+(,[0-9a-z]+)*$/i.test(target) && !existsSync(path.join(dataDir, "scenarios", `${target}.json`))) {
    const codes = target.split(",");
    const rows = named(db.prepare(`select code, name, type from cards where code in (${codes.map(() => "?").join(",")}) order by code`).all(...codes));
    const found = new Set(rows.map((row) => row.code));
    const unknown = codes.filter((code) => !found.has(code));
    if (rows.length > 0 && unknown.length === 0) return rows;
    if (unknown.length > 0 && codes.some((code) => /^\d/.test(code))) throw new Error(`no card has the code ${unknown.join(", ")}`);
  }
  const scenarioFile = path.join(dataDir, "scenarios", `${target}.json`);
  if (existsSync(scenarioFile)) {
    const scenario = JSON.parse(readFileSync(scenarioFile, "utf8")) as { cards: { code: string }[]; stages: string[]; nightmare?: { setupCard: string; cards: { code: string }[] } };
    const codes = new Set([...scenario.stages, ...scenario.cards.map((card) => card.code), ...(scenario.nightmare?.cards ?? []).map((card) => card.code)]);
    const all = named(db.prepare("select code, name, type from cards order by code").all());
    return all.filter((card) => codes.has(card.code));
  }
  const rows = named(db.prepare("select code, name, type from cards where printings like ? order by code").all(`%"pack":"${target}"%`));
  if (rows.length === 0) throw new Error(`${target} is no scenario id, pack or card code (pnpm data query "select id from ..." lists scenarios by file name in data/scenarios)`);
  return rows;
}

/** Which of the picture sources of data/sources.json holds a card's pinned file: "nightmare", "pictures" (the JvZijp proxies, ALeP and the booklets' PDFs) or "scans" (Hall of Beorn and RingsDB). */
export function sourceTags(sourcesPath = path.join(DATA_DIR, "sources.json")): Map<string, string> {
  const { sources } = JSON.parse(readFileSync(sourcesPath, "utf8")) as { sources: Record<string, { files?: { path: string; url: string }[] }> };
  const tags = new Map<string, string>();
  for (const kind of ["scans", "pictures", "nightmare"] as const) {
    for (const file of sources[kind]?.files ?? []) {
      const match = /^(?:scans|pictures)\/([^.]+)\.A\./.exec(file.path);
      if (!match?.[1]) continue;
      const hostname = new URL(file.url).hostname;
      const host = hostname.includes("google") ? "drive" : hostname.includes("hallofbeorn") || hostname === "s3.amazonaws.com" ? "hob" : hostname.includes("dragncards") ? "dragn" : hostname.includes("cardgame.tools") ? "cgtools" : hostname.includes("ringsdb") ? "ringsdb" : hostname.includes("asmodee") ? "pdf" : hostname;
      tags.set(match[1], kind === "nightmare" ? "nightmare" : kind === "pictures" ? `pic-${host}` : `scan-${host}`);
    }
  }
  return tags;
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/**
 * A card's packed picture, or for a fan-made card (never bundled, scripts/build/pack-origin.ts) the file its publisher pins, taken from the
 * picture cache or its pinned URL and cut and scaled like a bundled one (shrinkToMaxSide), so a region measured here holds on the table.
 */
async function pictureOf(code: string, fanMade: ReadonlyMap<string, FanMadePin>, log: Log): Promise<Buffer | null> {
  const file = path.join(SCANS_DIR, `${code}.jpg`);
  if (existsSync(file)) return readFileSync(file);
  const pin = fanMade.get(code)?.pin;
  if (!pin) return null;
  const cached = path.join(PICTURE_CACHE_DIR, pin.path.replace(/^pictures\//, ""));
  let body: Uint8Array;
  if (existsSync(cached) && sha256(readFileSync(cached)) === pin.sha256) body = readFileSync(cached);
  else {
    log.debug(`GET ${pin.url}`);
    body = (await fetchAtPin(pin.url, pin.sha256, (url) => fetchBytesRetrying(url, 120_000, log), log)).body;
    mkdirSync(path.dirname(cached), { recursive: true });
    writeFileSync(cached, body);
  }
  const host = new URL(pin.url).hostname;
  return Buffer.from(await shrinkToMaxSide(body, "", "A", code, host === "drive.usercontent.google.com" || host === "drive.google.com"));
}

async function cell(card: PortraitCard, portrait: Portrait, tag: string, file: Buffer): Promise<{ input: Buffer; label: string }> {
  const meta = await sharp(file).metadata();
  const picture = { width: meta.width ?? 1, height: meta.height ?? 1 };
  const cut = async (aspect: number, size: { width: number; height: number }) => {
    const rect = portraitSource(picture, portrait.region, portrait.focus, aspect);
    return sharp(file).extract({ left: Math.round(rect.x), top: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }).resize(size.width, size.height, { fit: "fill" }).png().toBuffer();
  };
  const square = await cut(1, { width: SQUARE, height: SQUARE });
  const arch = await cut(ARCH.width / ARCH.height, ARCH);
  const scale = THUMB.height / picture.height;
  const outline = (rect: { x: number; y: number; width: number; height: number }, colour: string) =>
    `<rect x="${rect.x * scale}" y="${rect.y * scale}" width="${rect.width * scale}" height="${rect.height * scale}" fill="none" stroke="${colour}" stroke-width="1.5"/>`;
  const region = { x: portrait.region.x * picture.width, y: portrait.region.y * picture.height, width: portrait.region.w * picture.width, height: portrait.region.h * picture.height };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${THUMB.width}" height="${THUMB.height}">${outline(region, "#00e0ff")}${outline(portraitSource(picture, portrait.region, portrait.focus, 1), "#ff2060")}</svg>`;
  const thumb = await sharp(file).resize(THUMB.width, THUMB.height, { fit: "fill" }).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  const strip = await sharp({ create: { width: SQUARE + ARCH.width + THUMB.width + 8, height: SQUARE, channels: 3, background: "#000" } })
    .composite([{ input: square, left: 0, top: 0 }, { input: arch, left: SQUARE + 4, top: 0 }, { input: thumb, left: SQUARE + ARCH.width + 8, top: 0 }])
    .png()
    .toBuffer();
  return { input: strip, label: `${card.code} ${portrait.layout} ${tag} ${card.name}` };
}

/** Draws the sheets of `cards` into `outDir`; returns the files written and the codes with no packed picture. */
export async function writeSheets(cards: PortraitCard[], tags: Map<string, string>, outDir: string, name: string, log: Log): Promise<{ sheets: string[]; missing: string[]; skipped: number }> {
  mkdirSync(outDir, { recursive: true });
  for (const old of readdirSync(outDir)) if (old.startsWith(`${name}-`) && old.endsWith(".png")) rmSync(path.join(outDir, old));
  const fanMade = new Map(loadFanMadePins().filter((pin) => !pin.key.endsWith(".B")).map((pin) => [pin.key, pin]));
  const missing: string[] = [];
  let skipped = 0;
  const cells: { input: Buffer; label: string }[] = [];
  for (const card of cards) {
    const portrait = portraitOf(card.code, card.type);
    if (!portrait) {
      skipped += 1;
      continue;
    }
    const picture = await pictureOf(card.code, fanMade, log);
    if (picture) cells.push(await cell(card, portrait, tags.get(card.code) ?? (fanMade.has(card.code) ? "alep" : "?"), picture));
    else missing.push(card.code);
  }
  const perSheet = COLUMNS * ROWS;
  const sheets: string[] = [];
  for (let first = 0; first < cells.length; first += perSheet) {
    const page = cells.slice(first, first + perSheet);
    const rows = Math.ceil(page.length / COLUMNS);
    const layers = page.flatMap((drawn, index) => {
      const left = (index % COLUMNS) * CELL.width + 4;
      const top = Math.floor(index / COLUMNS) * CELL.height + 2;
      const label = `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL.width - 8}" height="30"><text x="0" y="20" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" fill="#fff">${escape(drawn.label).slice(0, 52)}</text></svg>`;
      return [{ input: drawn.input, left, top }, { input: Buffer.from(label), left, top: top + SQUARE }];
    });
    const file = path.join(outDir, `${name}-${String(sheets.length + 1).padStart(2, "0")}.png`);
    await sharp({ create: { width: COLUMNS * CELL.width, height: rows * CELL.height, channels: 3, background: "#101010" } }).composite(layers).png().toFile(file);
    sheets.push(file);
  }
  log.debug(`${cells.length} portraits on ${sheets.length} sheets, ${skipped} cards of a type no avatar draws`);
  return { sheets, missing, skipped };
}

void (async function main() {
  if (!process.argv[1] || path.resolve(process.argv[1]) !== path.resolve(import.meta.filename)) return;
  await runScript("pack-portraits", async (log) => {
    const args = process.argv.slice(2).filter((arg) => arg !== "--");
    const outAt = args.indexOf("--out");
    const outDir = outAt >= 0 ? path.resolve(args[outAt + 1] ?? OUT_DIR) : OUT_DIR;
    const target = args.find((arg, index) => !arg.startsWith("--") && (outAt < 0 || index !== outAt + 1));
    if (!target) throw new Error("Usage: pnpm assets portraits <scenario-id | pack | code,code,...> [--out <folder>]");
    const cards = cardsOf(target);
    if (!existsSync(SCANS_DIR)) throw new Error(`no picture is packed in ${SCANS_DIR}: run pnpm assets scans first`);
    const { sheets, missing, skipped } = await writeSheets(cards, sourceTags(), outDir, target.includes(",") ? "codes" : target.replace(/[^\w.-]+/g, "_").slice(0, 60), log);
    if (missing.length > 0) log.warn(`no packed picture for ${missing.join(", ")}`);
    log.notice(`${sheets.length} sheet${sheets.length === 1 ? "" : "s"} in ${outDir} (${skipped} cards of a type no avatar draws left out)`);
    for (const sheet of sheets) log.info(sheet);
  });
})();
