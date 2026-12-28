import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { RAW_DIR, UPSCALED_CACHE_DIR } from "../../data/paths.ts";
import { keyOf, type ImageType, type LanguageFile } from "../../data/sources/language-pictures.ts";

// data/raw/<language>/upscaled.json: what the upscale decided for each card it has run (docs/development.md, Fan-made pictures in a build), committed so the choice is reviewable and the asset mirror can hold the chosen
// files. `pnpm assets language` reads it: a card whose entry says `ai` and names the original it still has is prepared from the upscaled file, any other card from its original.

/** An entry's key: the card code, with `.B` for a side B. */
export const entryKey = (entry: Pick<UpscaledEntry, "code" | "side">): string => keyOf({ code: entry.code, side: entry.side ?? "A" });

/** The version of the check (the band boxes, the thresholds, the rule): a cached reading of another version is read again. */
export const CHECK_VERSION = 1;

export type UpscaledEntry = {
  code: string;
  /** Named on a side B only. */
  side?: "B";
  /** The SHA-256 of the original this entry was made from; an entry of another original is ignored. */
  original: string;
  chosen: "ai" | "plain";
  reason: string;
  name: string | null;
  aiDistance: number | null;
  plainDistance: number | null;
  aiRead: string | null;
  plainRead: string | null;
  /** The file `pnpm assets language` prepares from: the upscaled picture for `ai`, the original for `plain`. */
  file: { sha256: string; size: number; width: number; height: number; type: ImageType };
};

export type UpscaledReport = { version: number; model: string; ocrData: string; files: UpscaledEntry[] };

export const reportPath = (language: string, raw: string = RAW_DIR): string => path.join(raw, language, "upscaled.json");

/** Where the upscaled pictures of a language are cached: `<dir>/<language>/<sha256>.webp`, beside each original's `<sha256 of the original>.json` reading. */
export const upscaledDir = (language: string, cache: string = UPSCALED_CACHE_DIR): string => path.join(cache, language);
export const upscaledFile = (language: string, hash: string, cache: string = UPSCALED_CACHE_DIR): string => path.join(upscaledDir(language, cache), `${hash}.webp`);

export const renderReport = (report: UpscaledReport): string => `${JSON.stringify({ ...report, files: [...report.files].sort((a, b) => a.code.localeCompare(b.code) || entryKey(a).localeCompare(entryKey(b))) }, null, 2)}\n`;

export function readReport(language: string, raw: string = RAW_DIR): UpscaledReport | null {
  const file = reportPath(language, raw);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as UpscaledReport) : null;
}

export const writeReport = (language: string, report: UpscaledReport, raw: string = RAW_DIR): void => writeFileSync(reportPath(language, raw), renderReport(report));

/** The entry that says `ai` for a picture whose original is still the one it was made from, or undefined. */
export function aiEntryFor(report: UpscaledReport | null, row: Pick<LanguageFile, "code" | "side" | "sha256">): UpscaledEntry | undefined {
  return report?.files.find((entry) => entryKey(entry) === keyOf(row) && entry.original === row.sha256 && entry.chosen === "ai");
}
