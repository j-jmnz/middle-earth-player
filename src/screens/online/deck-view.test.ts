// The other player's deck as the waiting room's sheet lists it: heroes in face order, cards by name with their copies, the card line by type.
import { describe, expect, it } from "vitest";

import { cardLine, deckRows, type CardWords } from "./deck-view";

const cards: Record<string, CardWords> = {
  g: { name: "Gimli", type: "hero", sphere: "tactics", threat: 11 },
  f: { name: "Feint", type: "event", sphere: "tactics", threat: null },
  v: { name: "Veteran Axehand", type: "ally", sphere: "tactics", threat: null },
  n: { name: "Sword that was Broken", type: "attachment", sphere: null, threat: null },
};

describe("deck rows", () => {
  it("lists the heroes in the face's order and the cards by name with their copies and the total", () => {
    const rows = deckRows({ heroes: ["g"], threat: 11, shared: [], cards: [["v", 3], ["n", 1], ["f", 3], ["x", 2]] }, (code) => cards[code]);
    expect(rows.heroes).toEqual([{ code: "g", name: "Gimli", line: "Tactics · Threat 11", copies: 1 }]);
    expect(rows.deck.map((row) => [row.name, row.line, row.copies])).toEqual([
      ["Feint", "Event · Tactics", 3],
      ["Sword that was Broken", "Attachment · Neutral", 1],
      ["Veteran Axehand", "Ally · Tactics", 3],
      ["x", "", 2],
    ]);
    expect(rows.count).toBe(9);
  });

  it("keeps the order by code units in English and takes the Spanish alphabet with Spanish names", () => {
    const named: Record<string, CardWords> = { a: { ...cards.f!, name: "eagle" }, b: { ...cards.f!, name: "Zed" } };
    const face = { heroes: [], threat: 0, shared: [], cards: [["a", 1], ["b", 1]] as [string, number][] };
    expect(deckRows(face, (code) => named[code]).deck.map((row) => row.name)).toEqual(["Zed", "eagle"]);
    expect(deckRows(face, (code) => named[code], new Map([["a", "Águila"], ["b", "Zeta"]])).deck.map((row) => row.shownName)).toEqual(["Águila", "Zeta"]);
  });

  it("has no deck rows for a face with no cards", () => {
    expect(deckRows({ heroes: ["g"], threat: 11, shared: [] }, (code) => cards[code])).toMatchObject({ deck: [], count: 0 });
  });

  it("reads a hero's line with no threat as the sphere alone", () => {
    expect(cardLine({ name: "H", type: "hero", sphere: "lore", threat: null })).toBe("Lore");
  });
});
