import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { loadCards } from "../load-cards.ts";
import { DATA_DIR } from "../paths.ts";
import { publisherPins } from "../printed/fan-made-pins.ts";
import { alepSpanishFiles, keptRow } from "./alep-spanish.ts";
import { driveFileUrl } from "./jvzijp.ts";
import { keyOf, languageRow, readLanguageRows } from "./language-pictures.ts";
import { PNG } from "./test-images.ts";

const INGOLD = "c2411ac7-6958-4fa5-9713-02db5792c387";
const QUEST = "be9efa00-c748-45e7-8d81-b5a02e12a909";
const PURSUIT = "0706d315-a313-46e1-bd7a-9c1e16a1db0e";
type Asked = Pick<Card, "code" | "origin" | "printings">;
const card = (code: string, uuid: string, publisher: string | null = "alep") => ({ code, printings: [{ octgnGuid: uuid }], ...(publisher ? { origin: { publisher, version: "1" } } : {}) }) as unknown as Asked;
const file = (name: string) => ({ path: name, id: name.length.toString() });

describe("A Long-extended Party's Spanish pictures", () => {
  it("match a card by its uuid and side, in the Spanish folders alone", () => {
    const listing = [
      file(`ALeP - Children of Eorl.Spanish/001-Ingold----${INGOLD}.png`),
      file(`ALeP - Children of Eorl.Spanish/0.3-Sangre en el Isen----${QUEST}-2.png`),
      file(`ALeP - Children of Eorl.Spanish/0.3-Sangre en el Isen----${QUEST}.png`),
      file(`ALeP - The Brandywine Pursuit.English/001-A card----${PURSUIT}.png`),
    ];
    const files = alepSpanishFiles(listing, [card("301049", INGOLD.toUpperCase()), card("300001", QUEST), card("308001", PURSUIT)]);
    expect(files.map((each) => [keyOf(each), each.url])).toEqual([
      ["300001", driveFileUrl(listing[2]!.id)],
      ["300001.B", driveFileUrl(listing[1]!.id)],
      ["301049", driveFileUrl(listing[0]!.id)],
    ]);
  });

  it("take no official card, and refuse a file with no uuid in its name", () => {
    expect(alepSpanishFiles([file(`ALeP - Children of Eorl.Spanish/001-Ingold----${INGOLD}.png`)], [card("01001", INGOLD, null)])).toEqual([]);
    expect(() => alepSpanishFiles([file("ALeP - Children of Eorl.Spanish/notes.txt")], [])).toThrow("notes.txt");
  });

  it("are fetched again only when the kept file, its pin or its address changed", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "alep-spanish-"));
    const wanted = { code: "301049", side: "A" as const, url: "https://example.test/1", file: "x" };
    const row = languageRow(wanted, PNG);
    const earlier = new Map([[keyOf(row), row]]);
    expect(keptRow(wanted, earlier, dir)).toBeNull();
    writeFileSync(path.join(dir, "301049.png"), PNG);
    expect(keptRow(wanted, earlier, dir)).toEqual(row);
    expect(keptRow({ ...wanted, url: "https://example.test/2" }, earlier, dir)).toBeNull();
    expect(keptRow(wanted, new Map(), dir)).toBeNull();
    writeFileSync(path.join(dir, "301049.png"), "another file");
    expect(keptRow(wanted, earlier, dir)).toBeNull();
  });
});

describe("the committed rows", () => {
  const rows = readLanguageRows("alep-spanish");
  const cards = new Map(loadCards().map((each) => [each.code, each]));

  it("are fan-made cards only, and no key is also an official row's, so the two lists join with no card twice", () => {
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => cards.get(row.code)?.origin?.publisher !== "alep").map(keyOf)).toEqual([]);
    const official = new Set(readLanguageRows("spanish").map(keyOf));
    expect(rows.map(keyOf).filter((key) => official.has(key))).toEqual([]);
    expect(new Set(rows.map(keyOf)).size).toBe(rows.length);
  });

  it("pin no file as an English picture", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Parameters<typeof publisherPins>[0] };
    expect([...publisherPins(sources, "alep").keys()]).toEqual([...publisherPins({ alep: sources["alep"] }, "alep").keys()]);
  });
});
