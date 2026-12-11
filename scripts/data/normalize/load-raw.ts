import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { parseRingsDbCards, parseRingsDbPacks, type RingsDbCard, type RingsDbPack } from "../../../src/catalog/boundary.ts";
import { RAW_DIR } from "../paths.ts";
import { hobCardSchema, hobScenarioIndexSchema, hobScenarioSchema, type HobCard } from "../sources/hallofbeorn.ts";

export type RawData = {
  packs: RingsDbPack[];
  ringsdb: Map<string, RingsDbCard[]>;
  hob: HobCard[];
  scenarios: z.infer<typeof hobScenarioSchema>[];
  // Hall of Beorn's list of every scenario with its product and number (Scenarios.json).
  scenarioIndex: z.infer<typeof hobScenarioIndexSchema>;
  // DragnCards cardDb rows by databaseId, which equals Hall of Beorn's OctgnGuid for the Black Riders and Road Darkens printings.
  dragn: Map<string, Record<string, string>>;
  // The same rows by databaseId with the two sides of a double-sided card kept apart: DragnCards files a side B as a second row of the
  // id (picture `<id>.B.jpg`), and `dragn` keeps the last row of an id, so the Dream-chaser build reads the sides from here.
  dragnSides: Map<string, { a?: Record<string, string>; b?: Record<string, string> }>;
  // The DragnCards JSON-with-comments files as fetched; the scenario builder parses them.
  dragnRaw: { preBuiltDecks: string; alepDecks: string[] };
  // Where DragnCards keeps card pictures, for example https://dragncards-lotrlcg.s3.amazonaws.com/cards/English/.
  dragnImagePrefix: string;
};

// The DragnCards plugin's `alep` branch (scripts/data/sources/dragncards.ts): one table for each A Long-extended Party set and the load lists, which join the main branch's below.
const ALEP_DRAGN_DIR = path.join(RAW_DIR, "dragncards", "alep");

function alepFiles(kind: "tsvs" | "jsons", ending: string): string[] {
  const dir = path.join(ALEP_DRAGN_DIR, kind);
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(ending) && !name.endsWith(".menu.json")).sort().map((name) => path.join(dir, name)) : [];
}

function readDragnCards(): Pick<RawData, "dragn" | "dragnSides"> {
  const rows = new Map<string, Record<string, string>>();
  const sides = new Map<string, { a?: Record<string, string>; b?: Record<string, string> }>();
  // A fan-made table's id may not be an official card's: the two branches share the databaseId space, and a clash would let one card shadow the other.
  const main = new Set<string>();
  for (const file of [path.join(RAW_DIR, "dragncards", "cardDb.tsv"), ...alepFiles("tsvs", ".tsv")]) {
    const lines = readFileSync(file, "utf8").split("\n");
    const header = (lines[0] ?? "").split("\t");
    const fanMade = file !== path.join(RAW_DIR, "dragncards", "cardDb.tsv");
    for (const line of lines.slice(1)) {
      if (line === "") continue;
      const cells = line.split("\t");
      const row = Object.fromEntries(header.map((key, index) => [key, cells[index] ?? ""]));
      if (!row.databaseId) continue;
      if (fanMade && main.has(row.databaseId)) throw new Error(`${path.relative(RAW_DIR, file)}: the card id ${row.databaseId} (${row.name}) is also a main-branch card`);
      if (!fanMade) main.add(row.databaseId);
      rows.set(row.databaseId, row);
      const have = sides.get(row.databaseId) ?? {};
      sides.set(row.databaseId, /\.B\.[a-z]+$/.test(row.imageUrl ?? "") ? { ...have, b: row } : { ...have, a: row });
    }
  }
  return { dragn: rows, dragnSides: sides };
}

function readJson(...parts: string[]): unknown {
  return JSON.parse(readFileSync(path.join(RAW_DIR, ...parts), "utf8")) as unknown;
}

/**
 * RingsDB lists some official cards inside an ALeP pack (Glorfindel 04101 in The Nine are Abroad, Brand son of Bain 02072 in The Siege of Erebor): a stand-in the
 * fan-made set prints beside its own cards. The card keeps its official record and gets no ALeP printing, since a card printed in packs of two origins is a build
 * failure (normalize/origin.ts, stampCardOrigins). A card of an ALeP pack that an official pack lists too is dropped from the ALeP pack's list.
 */
export function withoutOfficialReprints(ringsdb: Map<string, RingsDbCard[]>, packs: readonly { code: string; name: string }[]): void {
  const alep = new Set(packs.filter((pack) => pack.name.startsWith("ALeP -")).map((pack) => pack.code));
  const official = new Set([...ringsdb].filter(([code]) => !alep.has(code)).flatMap(([, cards]) => cards.map((card) => card.code)));
  for (const code of alep) {
    const kept = (ringsdb.get(code) ?? []).filter((card) => !official.has(card.code));
    if (kept.length > 0) ringsdb.set(code, kept);
    else ringsdb.delete(code);
  }
}

// Reads data/raw only. No network.
export function loadRaw(): RawData {
  const packs = parseRingsDbPacks(readJson("ringsdb", "packs.json"));
  const ringsdb = new Map<string, RingsDbCard[]>();
  for (const file of readdirSync(path.join(RAW_DIR, "ringsdb", "cards")).sort()) {
    const pack = file.replace(/\.json$/, "");
    const cards = parseRingsDbCards(readJson("ringsdb", "cards", file), pack);
    if (cards.length > 0) ringsdb.set(pack, cards);
  }
  withoutOfficialReprints(ringsdb, packs);
  const hob = ["EncounterCards", "QuestCards", "PlayerCards"].flatMap((kind) => z.array(hobCardSchema).parse(readJson("hallofbeorn", `${kind}.json`)));
  const scenarios = readdirSync(path.join(RAW_DIR, "hallofbeorn", "Scenarios"))
    .sort()
    .map((file) => hobScenarioSchema.parse(readJson("hallofbeorn", "Scenarios", file)));
  return { packs: packs.filter((pack) => ringsdb.has(pack.code)), ringsdb, hob, scenarios, scenarioIndex: hobScenarioIndexSchema.parse(readJson("hallofbeorn", "Scenarios.json")), ...readDragnCards(), dragnImagePrefix: (readJson("dragncards", "imageUrlPrefix.json") as { imageUrlPrefix: { English: string } }).imageUrlPrefix.English, dragnRaw: { preBuiltDecks: readFileSync(path.join(RAW_DIR, "dragncards", "preBuiltDecks.json"), "utf8"), alepDecks: alepFiles("jsons", ".json").map((file) => readFileSync(file, "utf8")) } };
}
