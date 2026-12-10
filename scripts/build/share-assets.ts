// What the share card's two drawers share, written once from the files (docs/architecture.md, Accounts, the bot's card). The advance table: the width of every glyph of the card's four typefaces, read from their TTFs once, so the phone's
// drawing and the bot's Worker set a line to the same width without a font parser at run time. The app's Skia drawing sets a line one glyph at a time with no kerning
// (src/screens/feats/share/card-text.ts), so a table of advances is its exact measure. `pnpm assets share-assets` writes `src/campaign/feats/share/advances.generated.ts`;
// The bot's pictures: `discord/card-badges.generated.ts` imports each badge file for the Worker's bundle (Metro and Wrangler need literal paths). `pnpm assets share-assets` writes both; share-assets.test.ts fails when one is stale.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parse, type Font } from "opentype.js";

import { pictureIds } from "./pack-feats.ts";
import { isDirectRun, runScript, type Log } from "../log.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const FONTS_DIR = path.join(ROOT, "assets", "fonts");
export const BADGES_MODULE = path.join(ROOT, "discord", "card-badges.generated.ts");
export const ADVANCES_MODULE = path.join(ROOT, "src", "campaign", "feats", "share", "advances.generated.ts");

/** The typeface file of each font role (the roles of src/campaign/feats/share/ops.ts). */
export const ROLE_FILES = {
  display: "MarcellusSC-Regular.ttf",
  body: "BarlowSemiCondensed-Regular.ttf",
  bodySemi: "BarlowSemiCondensed-SemiBold.ttf",
  bodyBold: "BarlowSemiCondensed-Bold.ttf",
} as const;
export type Role = keyof typeof ROLE_FILES;

export type Advances = { unitsPerEm: number; notdef: number; advances: Record<number, number> };

export function parseFont(file: string): Font {
  const bytes = readFileSync(path.join(FONTS_DIR, file));
  return parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

/** The advance of each code point the typeface maps, in font units, and the advance of its missing-glyph box. */
export function readAdvances(file: string): Advances {
  const font = parseFont(file);
  const advances: Record<number, number> = {};
  for (let i = 0; i < font.glyphs.length; i += 1) {
    const glyph = font.glyphs.get(i);
    for (const unicode of glyph.unicodes) advances[unicode] = glyph.advanceWidth ?? 0;
  }
  return { unitsPerEm: font.unitsPerEm, notdef: font.glyphs.get(0).advanceWidth ?? 0, advances };
}

/** The text of the generated module. Each typeface's advances are one line, sorted by code point, so a diff shows what changed. */
export function advancesModule(): string {
  const roles = Object.keys(ROLE_FILES) as Role[];
  const lines = roles.map((role) => {
    const table = readAdvances(ROLE_FILES[role]);
    const entries = Object.keys(table.advances).map(Number).sort((a, b) => a - b).map((code) => `${code}: ${table.advances[code]}`);
    return `  ${role}: { unitsPerEm: ${table.unitsPerEm}, notdef: ${table.notdef}, advances: { ${entries.join(", ")} } },`;
  });
  return [
    "// Written by pnpm assets share-assets (scripts/build/share-assets.ts). Do not edit.",
    "// The advance of each code point of the share card's typefaces, in font units (leaf of src/campaign/feats/share).",
    'import type { FontRole } from "./ops.ts";',
    "",
    "export type FontAdvances = { unitsPerEm: number; notdef: number; advances: Readonly<Record<number, number>> };",
    "",
    "export const ADVANCES: Readonly<Record<FontRole, FontAdvances>> = {",
    ...lines,
    "};",
    "",
  ].join("\n");
}

/** The text of `discord/card-badges.generated.ts`: one static import for each picture of assets/images/feats (a feat's and a list's seal), so the bundler holds the bytes and the Worker fetches nothing. */
export function badgesModule(): string {
  const ids = pictureIds();
  return [
    "// Written by pnpm assets share-assets (scripts/build/share-assets.ts). Do not edit.",
    "// The badge pictures the bot's card draws, as the bytes the bundler holds (wrangler.toml, `rules`).",
    ...ids.map((id, i) => `import badge${i} from "../assets/images/feats/${id}.png";`),
    "",
    "export const BADGE_FILES: Readonly<Record<string, ArrayBuffer>> = {",
    ...ids.map((id, i) => `  ${JSON.stringify(id)}: badge${i},`),
    "};",
    "",
  ].join("\n");
}

if (isDirectRun(import.meta.url)) {
  void runScript("share-assets", (log: Log) => {
    const text = advancesModule();
    writeFileSync(ADVANCES_MODULE, text);
    writeFileSync(BADGES_MODULE, badgesModule());
    log.info(`wrote ${path.relative(ROOT, ADVANCES_MODULE)} (${text.length} characters) and ${path.relative(ROOT, BADGES_MODULE)}`);
  });
}
