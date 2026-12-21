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

describe("the progression tag", () => {
  const seats = [{ deckId: null, prebuilt: false, packs: [["Core"]] }];
  const base = { difficulty: "Normal", modeCard: null, seats };

  it("is optional: a setup stored before progressions reads as it did, and one with a tag reads back", () => {
    expect(readRunSetup(base)).toEqual(base);
    const tagged = { ...base, progression: { id: "p1", step: "core-set" } };
    expect(readRunSetup(tagged)).toEqual(tagged);
  });

  it("does not read a tag with an empty id or an extra field", () => {
    expect(readRunSetup({ ...base, progression: { id: "", step: "x" } })).toBeNull();
    expect(readRunSetup({ ...base, progression: { id: "p", step: "x", more: 1 } })).toBeNull();
  });

  it("is written by setupOf for a game dealt from a progression, with the packs of every card it brought, and not otherwise", () => {
    const packs = new Map<string, readonly string[]>([["hero", ["Core"]], ["card", ["Core"]], ["loot", ["HfG"]]]);
    const seat = { deckId: null, heroes: ["hero"], deck: ["card"], brought: ["hero", "card", "loot"] };
    const tagged = setupOf({ difficulty: "Normal", seats: [seat], known: null, packs, progression: { id: "p1", step: "s" } });
    expect(tagged.progression).toEqual({ id: "p1", step: "s" });
    expect(tagged.seats[0]?.packs).toEqual([["Core"], ["HfG"]]);
    const plain = setupOf({ difficulty: "Normal", seats: [{ deckId: null, heroes: ["hero"], deck: ["card"] }], known: null, packs });
    expect("progression" in plain).toBe(false);
    expect(plain.seats[0]?.packs).toEqual([["Core"]]);
  });
});
