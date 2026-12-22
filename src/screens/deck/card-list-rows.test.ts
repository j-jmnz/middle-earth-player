import { describe, expect, it } from "vitest";

import { cardListRows, type CardListHero } from "./card-list-rows.ts";
import { editorCardsOf } from "./editor-cards.ts";
import type { DeckFace } from "./status.ts";

function face(code: string, name: string, typeCode: string, cost: string): DeckFace {
  return { code, name, typeCode, typeName: typeCode, sphereCode: "lore", sphereName: "Lore", imagesrc: null, threat: null, cost, deckLimit: 3 } as DeckFace;
}

const faces = new Map<string, DeckFace>([
  ["a1", face("a1", "Henamarth Riversong", "ally", "1")],
  ["a2", face("a2", "Daughter of the Nimrodel", "ally", "3")],
  ["e1", face("e1", "Lore of Imladris", "event", "2")],
  ["s1", face("s1", "Protector of Lórien", "attachment", "1")],
]);
const aragorn: CardListHero = { code: "h1", name: "Aragorn", threat: 12, sphereCode: "leadership", imagesrc: null };

describe("cardListRows", () => {
  it("lists the heroes, each type the deck holds by name, then the side deck", () => {
    const deck = editorCardsOf([{ code: "a1", count: 2 }, { code: "e1", count: 3 }, { code: "a2", count: 1 }], faces, "deck");
    const side = editorCardsOf([{ code: "s1", count: 1 }], faces, "side");
    const rows = cardListRows([aragorn], deck, side, 3);
    expect(rows.map((row) => row.key)).toEqual(["heading-hero", "hero-h1", "type-ally", "deck-a2", "deck-a1", "type-event", "deck-e1", "heading-side", "side-s1"]);
    expect(rows[0]).toMatchObject({ title: "Heroes", count: "1 of 3" });
    expect(rows[2]).toMatchObject({ title: "Allies", count: "3" });
    expect(rows[7]).toMatchObject({ title: "Side deck", count: "1" });
  });

  it("says the deck is empty and leaves out an empty side deck", () => {
    const rows = cardListRows([], [], [], 4);
    expect(rows).toEqual([
      { kind: "heading", key: "heading-hero", title: "Heroes", count: "0 of 4" },
      { kind: "empty", key: "empty-hero", text: "No heroes yet." },
      { kind: "empty", key: "empty-cards", text: "No cards yet." },
    ]);
  });

  it("heads an empty side deck with what a contract takes from it", () => {
    const rows = cardListRows([], [], [], 3, undefined, "The loot deck comes from here.");
    expect(rows.slice(3)).toEqual([
      { kind: "heading", key: "heading-side", title: "Side deck", count: "0" },
      { kind: "note", key: "note-side", text: "The loot deck comes from here." },
    ]);
  });
});
