import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { duration, runScript, type Log } from "../log.ts";
import { packBookletsHere } from "../build/pack-booklets.ts";
import { DATA_DIR } from "./paths.ts";
import { SYNC_USAGE, syncArguments } from "./sync-args.ts";
import { syncAlepSpanish } from "./sources/alep-spanish.ts";
import { syncAlep } from "./sources/alep.ts";
import { syncDragnCards } from "./sources/dragncards.ts";
import { recordChanges, type SourceRecord } from "./sources/fetch.ts";
import { syncGerman } from "./sources/german.ts";
import { syncItalian } from "./sources/italian.ts";
import { syncHallOfBeorn } from "./sources/hallofbeorn.ts";
import { syncIcons } from "./sources/icons.ts";
import { syncNightmare } from "./sources/nightmare.ts";
import { syncPictures } from "./sources/pictures.ts";
import { syncRingsDb } from "./sources/ringsdb.ts";
import { syncRules } from "./sources/rules.ts";
import { syncRulings } from "./sources/rulings.ts";
import { declaredOrigin } from "./sources/origins.ts";
import { syncScans } from "./sources/scans.ts";
import { syncSpanishHd } from "./sources/spanish-hd.ts";
import { syncSpanishText } from "./sources/spanish-text.ts";
import { syncSpanish } from "./sources/spanish.ts";
import { syncUpscale } from "./sources/upscale.ts";

// The only network command. Refreshes data/raw and .cache/pdf, then records every pin in data/sources.json.
// Usage: pnpm data sync [ringsdb|hallofbeorn|dragncards|rules|scans|pictures|nightmare|alep|alep-spanish|italian|spanish|spanish-text|spanish-hd|german|icons|rulings|upscale]... [--verbose]
// `scans --pack <id>` and `--codes <code,...>` pin only that pack's or those player cards (sources/scans.ts). --verbose logs every request with its status, size and time.
type Run = { previous: SourceRecord | undefined; branch: string | null; from: string | null };
const ADAPTERS: Record<string, (log: Log, run: Run) => Promise<SourceRecord>> = {
  ringsdb: syncRingsDb,
  hallofbeorn: syncHallOfBeorn,
  dragncards: (log, run) => syncDragnCards(log, run),
  rules: syncRules,
  scans: syncScans,
  pictures: syncPictures,
  nightmare: syncNightmare,
  alep: syncAlep,
  "alep-spanish": syncAlepSpanish,
  italian: syncItalian,
  spanish: syncSpanish,
  "spanish-text": syncSpanishText,
  "spanish-hd": (log, run) => syncSpanishHd(log, run),
  german: syncGerman,
  icons: syncIcons,
  rulings: syncRulings,
  upscale: syncUpscale,
};

function readSources(file: string, log: Log): Record<string, SourceRecord> {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    log.info(`${path.relative(process.cwd(), file)} does not exist yet: first run`);
    return {};
  }
  return (JSON.parse(text) as { sources: Record<string, SourceRecord> }).sources;
}

void runScript("data:sync", async (log) => {
  const { wanted, help, branch, from } = syncArguments(process.argv.slice(2));
  if (help) {
    log.info(SYNC_USAGE);
    return;
  }
  const unknown = wanted.filter((id) => !ADAPTERS[id]);
  if (unknown.length > 0) throw new Error(`Unknown source ${unknown.join(", ")}. Sources: ${Object.keys(ADAPTERS).join(", ")}`);
  const ids = wanted.length > 0 ? wanted : Object.keys(ADAPTERS);
  // scans, pictures and nightmare read data/cards, so they run after a build; alep downloads the publisher's whole English picture set, and alep-spanish its Spanish one; italian reads data/cards and asks the Italian bucket for each picture; spanish and german do the same on their sites and keep each file in .cache/pictures-<language>; spanish-text reads the Spanish site's card records and keeps each answer in .cache/spanish-text; spanish-hd reads files on this machine (--from). A bare `data sync` leaves them to the explicit command.
  if (wanted.length === 0) {
    for (const id of ["scans", "pictures", "nightmare", "alep", "alep-spanish", "italian", "spanish", "spanish-text", "spanish-hd", "german", "rulings", "upscale"]) ids.splice(ids.indexOf(id), 1);
    log.info("scans, pictures, nightmare, alep, alep-spanish, italian, spanish, spanish-text, spanish-hd, german, rulings and upscale are skipped without naming them (scans, pictures, nightmare, italian, spanish, spanish-text, german and rulings read data/cards; upscale downloads the Spanish upscale's model and OCR data: run pnpm data build, then pnpm data sync scans pictures nightmare italian spanish spanish-text german rulings)");
  }
  log.info(`sources: ${ids.join(", ")}`);
  const file = path.join(DATA_DIR, "sources.json");
  const previous = readSources(file, log);
  const records: Record<string, SourceRecord> = { ...previous };
  const done: string[] = [];
  for (const id of ids) {
    const adapter = ADAPTERS[id];
    if (!adapter) continue;
    const sourceLog = log.child(id);
    const begin = performance.now();
    sourceLog.info("start");
    try {
      records[id] = { ...(await adapter(sourceLog, { previous: previous[id], branch, from })), ...declaredOrigin(id) };
    } catch (error) {
      // The raw files of the sources that finished are on disk, but their pins are not: say so before the error ends the run.
      if (done.length > 0) log.warn(`data/raw was refreshed for ${done.join(", ")}, but sources.json is not written: rerun those sources or restore data/raw with git`);
      throw new Error(`${id} failed after ${duration(performance.now() - begin)}`, { cause: error });
    }
    const record = records[id];
    if (record) sourceLog.info(`${recordChanges(previous[id], record)} (${duration(performance.now() - begin)})`);
    done.push(id);
  }
  const sorted = Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(file, `${JSON.stringify({ sources: sorted }, null, 2)}\n`);
  log.info(`wrote ${path.relative(process.cwd(), file)}; run pnpm data build next`);
  // The booklet PDFs the app bundles come from the rules just fetched (assets/booklets, read by metro.config.js).
  if (ids.includes("rules")) await packBookletsHere(log.child("booklets"));
});
