// The card_words rows of the catalog from data/cards-es.json (catalog.ts; docs/architecture.md, Spanish card text).
import { describe, expect, it } from "vitest";

import { wordRows } from "./catalog.ts";

describe("wordRows", () => {
  it("writes a row for each side that has Spanish words", () => {
    const rows = wordRows(
      [
        { code: "02", name: "Dos", nameB: "Dos B", textB: "Texto B." },
        { code: "01", name: "Uno", traits: "Orco.", text: "Texto.", shadow: "Sombra." },
        { code: "03", noName: "no record", held: ["no record"] },
      ],
      new Set(["01", "02", "03"]),
    );
    expect(rows).toEqual([
      { code: "01", side: "A", language: "es", name: "Uno", traits: "Orco.", text: "Texto.", shadow: "Sombra." },
      { code: "02", side: "A", language: "es", name: "Dos", traits: null, text: null, shadow: null },
      { code: "02", side: "B", language: "es", name: "Dos B", traits: null, text: "Texto B.", shadow: null },
    ]);
  });

  it("refuses a card the data does not hold", () => {
    expect(() => wordRows([{ code: "09", name: "Nueve" }], new Set())).toThrow(/09/);
  });
});
