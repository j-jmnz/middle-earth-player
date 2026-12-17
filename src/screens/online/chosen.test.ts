// The deck each table was picked with (chosen.ts): Play again with Keep the same decks carries the deck this device picked for the old table to the new one, marked kept, and carries nothing when none was picked.
import { describe, expect, it } from "vitest";

import { carryDeck, chosenDeck, forgetDeck, rememberDeck } from "./chosen";

describe("carryDeck", () => {
  it("copies the deck and the Ring-bearer to the new code and marks them kept", () => {
    rememberDeck("old-1", "deck-1", "ring-1");
    expect(carryDeck("old-1", "new-1")).toBe(true);
    expect(chosenDeck("new-1")).toEqual({ deckId: "deck-1", ringBearer: "ring-1", kept: true });
    expect(chosenDeck("old-1")?.kept).toBe(false);
    forgetDeck("old-1");
    forgetDeck("new-1");
  });

  it("carries nothing for a table with no picked deck", () => {
    expect(carryDeck("none-1", "new-2")).toBe(false);
    expect(chosenDeck("new-2")).toBeNull();
    rememberDeck("old-2", null, null);
    expect(carryDeck("old-2", "new-2")).toBe(false);
    forgetDeck("old-2");
  });
});
