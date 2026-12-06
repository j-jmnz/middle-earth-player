import { describe, expect, it } from "vitest";

import { mergeDecks } from "./merge-decks.ts";

const deck = (count: number) => ({ cards: Array.from({ length: count }, () => 1) });

describe("mergeDecks", () => {
  it("adds the alep lists and lets one replace an empty stub of the main branch", () => {
    const merged = mergeDecks([{ A: deck(2), Q: deck(0) }, { Q: deck(3), B: deck(1) }]);
    expect(Object.keys(merged).sort()).toEqual(["A", "B", "Q"]);
    expect(merged.Q?.cards).toHaveLength(3);
  });

  it("refuses an alep list that would replace a main list that deals cards", () => {
    expect(() => mergeDecks([{ A: deck(2) }, { A: deck(1) }])).toThrow("deals cards in the main branch");
  });
});
