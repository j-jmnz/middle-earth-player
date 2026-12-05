import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { temporaryCatalog } from "../../../test/harness/temp-catalog";
import { deckExportText, type ExportFace } from "./export-text.ts";
import { exportFaces } from "./store.ts";
import { starterDeck, WISDOM_ID } from "./starter-decks.ts";

function face(name: string, typeCode: string, packName = "Core Set", packOrder: [number, number] = [1, 1], quantity = 3): ExportFace {
  return { name, typeCode, packName, packOrder, quantity };
}

// RingsDB's text import (DeckImporter, parseTextImport): a line's count, then its name and pack. A line whose name and pack match
// no card is skipped, and "Sideboard" alone starts the side deck. The test reads the export back the same way.
function ringsDbImport(text: string, faces: ReadonlyMap<string, ExportFace>): { main: Record<string, number>; side: Record<string, number> } {
  const content = { main: {} as Record<string, number>, side: {} as Record<string, number> };
  let side = false;
  for (const raw of text.split("\n")) {
    if (raw.trim() === "Sideboard") {
      side = true;
      continue;
    }
    let lineText = raw;
    let quantity = 1;
    const count = /(x\d+|\d+x)/u.exec(lineText);
    if (count?.[1]) {
      quantity = Number(count[1].replace("x", ""));
      lineText = lineText.replace(count[1], "");
    }
    const named = /^\s*([\p{Ll}\p{Lu}\p{N}\-.'!: ]+)\(?([^)]*)\)?/u.exec(lineText);
    if (!named?.[1]) continue;
    const name = named[1].trim();
    const pack = (named[2] ?? "").trim();
    const code = [...faces.entries()].find(([, card]) => card.name.replace(/’/g, "'") === name && (!pack || card.packName === pack))?.[0];
    if (code) (side ? content.side : content.main)[code] = quantity;
  }
  return content;
}

describe("deckExportText", () => {
  const faces = new Map<string, ExportFace>([
    ["h1", face("Bilbo Baggins", "hero", "The Hunt for Gollum", [10, 1], 1)],
    ["h2", face("Glorfindel", "hero", "Core Set", [1, 1], 1)],
    ["a1", face("Gandalf", "ally", "Core Set", [1, 1], 4)],
    ["t1", face("Unexpected Courage", "attachment", "Core Set", [1, 1], 1)],
    ["e1", face("A Test of Will", "event")],
    ["c1", face("Messenger of the King", "contract", "The Land of Sorrow", [20, 4], 1)],
    ["s1", face("Gandalf’s Search", "event", "The Hunt for Gollum", [10, 1], 3)],
  ]);
  const deck = {
    name: " Hobbit Lore ",
    heroes: ["h1", "h2"],
    cards: [
      { code: "a1", count: 3 },
      { code: "t1", count: 2 },
      { code: "e1", count: 3 },
      { code: "c1", count: 1 },
      { code: "unknown", count: 3 },
    ],
    side: [{ code: "s1", count: 2 }],
  };

  it("writes RingsDB's layout: the name, the packs, each type's titles and the side deck", () => {
    expect(deckExportText(deck, faces)).toBe(
      [
        "Deck: Hobbit Lore",
        "",
        "Packs: From Core Set (2) to The Land of Sorrow",
        "",
        "",
        "Heroes (2)",
        "",
        "1x Bilbo Baggins (The Hunt for Gollum)",
        "1x Glorfindel (Core Set)",
        "",
        "Allies (1)",
        "",
        "3x Gandalf (Core Set)",
        "",
        "Attachments (1)",
        "",
        "2x Unexpected Courage (Core Set)",
        "",
        "Events (1)",
        "",
        "3x A Test of Will (Core Set)",
        "",
        "Contract (1)",
        "",
        "1x Messenger of the King (The Land of Sorrow)",
        "",
        "Sideboard",
        "",
        "2x Gandalf's Search (The Hunt for Gollum)",
        "",
      ].join("\n"),
    );
  });

  it("reads back through RingsDB's text import to the same cards", () => {
    const text = deckExportText(deck, faces);
    expect(ringsDbImport(text, faces)).toEqual({ main: { h1: 1, h2: 1, a1: 3, t1: 2, e1: 3, c1: 1 }, side: { s1: 2 } });
  });

  it("keeps a deck named after a card, or with a count in its name, from reading back as a card", () => {
    expect(ringsDbImport(deckExportText({ name: "Glorfindel", heroes: ["h1"], cards: [] }, faces), faces).main).toEqual({ h1: 1 });
    expect(ringsDbImport(deckExportText({ name: "Gandalf 2x", heroes: ["h1"], cards: [] }, faces), faces).main).toEqual({ h1: 1 });
  });

  it("names one pack alone, and keeps the four type headings of an empty deck", () => {
    expect(deckExportText({ name: "Solo", heroes: ["h2"], cards: [] }, faces)).toBe("Deck: Solo\n\nPacks: Core Set\n\n\nHeroes (1)\n\n1x Glorfindel (Core Set)\n\nAllies (0)\n\n\nAttachments (0)\n\n\nEvents (0)\n");
  });

  it("names each starter card with its RingsDB pack, and reads back whole", () => {
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const printed = starterDeck(WISDOM_ID);
    const codes = [...printed.heroes, ...printed.cards.map((card) => card.code)];
    const built = exportFaces(catalog, codes);
    expect([...built.keys()].sort()).toEqual([...new Set(codes)].sort());
    const text = deckExportText(printed, built);
    expect(text).toContain("1x Gandalf (The Road Darkens)");
    expect(text).toContain("1x Théodred (Core Set)");
    const read = ringsDbImport(text, built);
    expect(read.main).toEqual(Object.fromEntries([...printed.heroes.map((code) => [code, 1]), ...printed.cards.map((card) => [card.code, card.count])]));
  });
});
