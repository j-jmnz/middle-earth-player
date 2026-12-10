// Rules: ltp.campaign-setup-checklist, dcce.hard-expert (data/rules/entries.json). How a finished game was set up (run-setup.ts), read from its dealt loadout.
import { describe, expect, it } from "vitest";

import { packSetsOf, readRunSetup, setupOf, unchangedPrebuilt, type KnownDeck } from "./run-setup.ts";

const KNOWN: KnownDeck[] = [{ heroes: ["01001", "01002", "01003"], cards: [{ code: "01013", count: 3 }, { code: "01014", count: 2 }] }];
const SAME = { heroes: ["01003", "01001", "01002"], deck: ["01014", "01013", "01014", "01013", "01013"] };

describe("unchangedPrebuilt", () => {
  it("is true for the heroes and the cards of a known deck, in any order", () => {
    expect(unchangedPrebuilt(SAME, KNOWN)).toBe(true);
  });

  it("is false when a card was added, dropped or swapped, or a hero was changed", () => {
    expect(unchangedPrebuilt({ ...SAME, deck: [...SAME.deck, "01015"] }, KNOWN)).toBe(false);
    expect(unchangedPrebuilt({ ...SAME, deck: SAME.deck.slice(1) }, KNOWN)).toBe(false);
    expect(unchangedPrebuilt({ ...SAME, deck: [...SAME.deck.slice(1), "01015"] }, KNOWN)).toBe(false);
    expect(unchangedPrebuilt({ ...SAME, deck: [...SAME.deck.slice(1), "01013"] }, KNOWN)).toBe(false);
    expect(unchangedPrebuilt({ ...SAME, heroes: ["01001", "01002", "01004"] }, KNOWN)).toBe(false);
    expect(unchangedPrebuilt(SAME, [])).toBe(false);
  });
});

describe("packSetsOf", () => {
  const packs = new Map<string, readonly string[]>([["a", ["Core"]], ["b", ["RevCore", "Core"]], ["c", ["Core"]], ["d", []]]);

  it("lists each distinct set of packs once, sorted", () => {
    expect(packSetsOf(["b", "a", "c", "a"], packs)).toEqual([["Core"], ["Core", "RevCore"]]);
  });

  it("is null with no pack data, or when no card has a pack", () => {
    expect(packSetsOf(["a"], undefined)).toBeNull();
    expect(packSetsOf(["d", "unknown"], packs)).toBeNull();
  });
});

describe("setupOf", () => {
  it("takes the difficulty, the mode card and each seat's deck", () => {
    const packs = new Map<string, readonly string[]>([["01001", ["Core"]], ["01013", ["Core"]]]);
    const setup = setupOf({ difficulty: "Nightmare", modeCard: "expert", seats: [{ deckId: "deck-1", ...SAME }, { deckId: null, heroes: ["01001"], deck: ["01013"] }], known: KNOWN, packs });
    expect(setup).toEqual({
      difficulty: "Nightmare",
      modeCard: "expert",
      seats: [
        { deckId: "deck-1", prebuilt: true, packs: [["Core"]] },
        { deckId: null, prebuilt: false, packs: [["Core"]] },
      ],
    });
  });

  it("has no mode card when the briefing chose none", () => {
    expect(setupOf({ difficulty: "Normal", seats: [], known: [] })).toEqual({ difficulty: "Normal", modeCard: null, seats: [] });
  });
});

describe("readRunSetup", () => {
  it("reads what it wrote and nothing else", () => {
    const unknown = setupOf({ difficulty: "Easy", seats: [{ deckId: "d", heroes: ["1"], deck: [] }], known: null });
    // With no list of known decks, no seat is said to be changed or unchanged.
    expect(unknown.seats[0]?.prebuilt).toBeNull();
    const setup = setupOf({ difficulty: "Easy", seats: [{ deckId: "d", heroes: ["1"], deck: [] }], known: [] });
    expect(readRunSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
    expect(readRunSetup(null)).toBeNull();
    expect(readRunSetup({ difficulty: "Hard", modeCard: null, seats: [] })).toBeNull();
    expect(readRunSetup({ ...setup, extra: 1 })).toBeNull();
  });
});
