import { parseRingsDbCards, parseRingsDbPacks } from "../../../src/catalog/boundary.ts";

import { bytes, createLog, type Log } from "../../log.ts";
import { combinedPin, fetchText, writeRaw, type SourceFile, type SourceRecord } from "./fetch.ts";

const PACKS_URL = "https://ringsdb.com/api/public/packs/";
// RingsDB lists A Long-extended Party's packs as "ALeP - <Set>", fan-made and not official printings. Only the packs named here are synced (each as its set is
// built, docs/brief.md, Fan-made content); the rest stay out, as do ALePMotKA's Messenger of the King stand-ins. Codes, not names: a pack's name can change.
// The second run holds the packs whose scenarios are not built (TSR, THo, SNiB, FitD, TMoG, TBP: their player cards only) and the three standalone scenarios (TSotS, TNaA, TSoEr);
// a pack whose cards belong to a scenario not built yet (TMoG2) stays out until that scenario is built (docs/scenarios/alep-player-cards.md).
const ALEP_PREFIX = "ALeP -";
export const ALEP_PACKS: readonly string[] = ["CoE", "TAP", "TSotS", "FotE", "TGoR", "TGC", "MotR", "BitI", "TNaA", "TSoEr", "TSR", "THo", "SNiB", "FitD", "TMoG", "TBP"];

/** The packs to snapshot: every official pack, and the ALeP packs `wanted` names (none of the others). */
export function syncedPacks<Pack extends { code: string; name: string }>(all: readonly Pack[], wanted: readonly string[] = ALEP_PACKS): Pack[] {
  const unknown = wanted.filter((code) => !all.some((pack) => pack.code === code && pack.name.startsWith(ALEP_PREFIX)));
  if (unknown.length > 0) throw new Error(`RingsDB lists no ALeP pack with the code ${unknown.join(", ")}`);
  return all.filter((pack) => !pack.name.startsWith(ALEP_PREFIX) || wanted.includes(pack.code));
}

// The test decks (data/decks/test-decks.json): RingsDB decklists the fixture games play, by decklist id.
export const TEST_DECKLISTS: readonly number[] = [41298, 53651, 53652];

function decklistUrl(id: number): string {
  return `https://ringsdb.com/api/public/decklist/${id}`;
}

function cardUrl(packCode: string): string {
  return `https://ringsdb.com/api/public/cards/${encodeURIComponent(packCode)}.json`;
}

export async function syncRingsDb(log: Log = createLog("ringsdb")): Promise<SourceRecord> {
  const files: SourceFile[] = [];
  const packsBody = await fetchText(PACKS_URL, undefined, log);
  files.push(writeRaw("ringsdb/packs.json", PACKS_URL, packsBody));
  const all = parseRingsDbPacks(JSON.parse(packsBody) as unknown);
  const packs = syncedPacks(all);
  log.info(`${packs.length} packs (${all.length - packs.length} ALeP packs skipped)`);
  const tick = log.progress(packs.length, "pack");
  for (const pack of packs) {
    const url = cardUrl(pack.code);
    const body = await fetchText(url, undefined, log);
    // Validates the shape before the snapshot is kept.
    let count: number;
    try {
      count = parseRingsDbCards(JSON.parse(body) as unknown, pack.code).length;
    } catch (error) {
      throw new Error(`RingsDB cards for ${pack.code} (${pack.name}) did not parse`, { cause: error });
    }
    files.push(writeRaw(`ringsdb/cards/${pack.code}.json`, url, body));
    tick(`${pack.code} ${pack.name}: ${count} cards, ${bytes(body.length)}`);
  }
  for (const id of TEST_DECKLISTS) {
    const url = decklistUrl(id);
    const body = await fetchText(url, undefined, log);
    const parsed = JSON.parse(body) as { id?: unknown };
    if (parsed.id !== id) throw new Error(`RingsDB decklist ${id} came back as ${String(parsed.id)}`);
    files.push(writeRaw(`ringsdb/decklists/${id}.json`, url, body));
    log.info(`decklist ${id}: ${bytes(body.length)}`);
  }
  return { id: "ringsdb", site: "https://ringsdb.com", pin: { kind: "sha256", value: combinedPin(files) }, fetchedAt: new Date().toISOString(), files };
}
