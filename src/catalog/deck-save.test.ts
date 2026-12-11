import { describe, expect, it } from "vitest";

import {
  CASUAL_DECK_MINIMUM,
  deckSaveRefusal,
  type DeckRestriction,
  type DeckSaveCard,
  type DeckSaveEntry,
} from "./deck-save.ts";

function card(overrides: Partial<DeckSaveCard> & Pick<DeckSaveCard, "name" | "typeCode">): DeckSaveCard {
  return {
    sphereCode: "neutral",
    deckLimit: 3,
    deckLegal: true,
    traits: null,
    ...overrides,
  };
}

function heroes(
  spheres: readonly string[],
  traits: readonly (string | null)[] = [],
): { codes: string[]; facts: Map<string, DeckSaveCard> } {
  const facts = new Map<string, DeckSaveCard>();
  const codes = spheres.map((sphere, index) => {
    const code = `h${index}`;
    facts.set(
      code,
      card({
        name: `Hero ${index}`,
        typeCode: "hero",
        sphereCode: sphere,
        deckLimit: 1,
        traits: traits[index] ?? null,
      }),
    );
    return code;
  });
  return { codes, facts };
}

function fill(
  facts: Map<string, DeckSaveCard>,
  count: number,
  sphere = "neutral",
): DeckSaveEntry[] {
  const cards: DeckSaveEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    const code = `c${index}`;
    facts.set(code, card({ name: `Card ${index}`, typeCode: "ally", sphereCode: sphere }));
    cards.push({ code, count: 1 });
  }
  return cards;
}

describe("deckSaveRefusal", () => {
  it("names the card that cannot be included in a deck (309046:A:1)", () => {
    const { codes, facts } = heroes(["leadership"]);
    const cards = fill(facts, 49, "leadership");
    facts.set("309046", card({ name: "Ring Wall A", typeCode: "attachment", deckLimit: 1 }));
    const refusal = deckSaveRefusal(codes, [...cards, { code: "309046", count: 1 }], facts, [], [{ kind: "notInDeck", cardCode: "309046" }]);
    expect(refusal).toEqual({ cardCode: "309046", cardName: "Ring Wall A", rule: "Cannot be included in a deck." });
  });

  it("saves three heroes and 50 matching cards", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 50, "leadership");
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("saves 1 or 2 heroes; refuses none, 4 heroes, and 49 cards (rr.deckbuilding)", () => {
    const one = heroes(["leadership"]);
    expect(deckSaveRefusal(one.codes, fill(one.facts, 50), one.facts)).toBeNull();
    const two = heroes(["leadership", "tactics"]);
    expect(deckSaveRefusal(two.codes, fill(two.facts, 50), two.facts)).toBeNull();
    const none = heroes([]);
    expect(deckSaveRefusal(none.codes, fill(none.facts, 50), none.facts)).toEqual({ cardCode: null, cardName: null, rule: "At least one hero." });

    const four = heroes(["leadership", "tactics", "spirit", "lore"]);
    expect(deckSaveRefusal(four.codes, fill(four.facts, 50), four.facts)).toEqual({
      cardCode: "h3",
      cardName: "Hero 3",
      rule: "At most three heroes.",
    });

    const three = heroes(["leadership", "tactics", "spirit"]);
    expect(deckSaveRefusal(three.codes, fill(three.facts, 49), three.facts)?.rule).toBe("At least 50 cards.");
  });

  it("takes a lower minimum from the caller: a casual deck's 30, a printed list's none (docs/brief.md, Deckbuilding)", () => {
    const three = heroes(["leadership", "tactics", "spirit"]);
    expect(deckSaveRefusal(three.codes, fill(three.facts, 29), three.facts, [], [], CASUAL_DECK_MINIMUM)?.rule).toBe("At least 30 cards.");
    expect(deckSaveRefusal(three.codes, fill(three.facts, 30), three.facts, [], [], CASUAL_DECK_MINIMUM)).toBeNull();
    expect(deckSaveRefusal(three.codes, fill(three.facts, 47), three.facts, [], [], 0)).toBeNull();
    // A contract's own size wins over it.
    expect(deckSaveRefusal(three.codes, fill(three.facts, 60), three.facts, [], [{ kind: "size", min: 100 }], CASUAL_DECK_MINIMUM)?.rule).toBe("At least 100 cards.");
  });

  it("refuses a fourth copy", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 46);
    facts.set("extra", card({ name: "Gandalf", typeCode: "ally" }));
    cards.push({ code: "extra", count: 4 });
    const refusal = deckSaveRefusal(codes, cards, facts, []);
    expect(refusal?.cardName).toBe("Gandalf");
    expect(refusal?.rule).toBe("At most three copies.");
  });

  it("refuses split lines of the same card once the counts are summed", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 46);
    facts.set("01073", card({ name: "Gandalf", typeCode: "ally", sphereCode: "neutral", deckLimit: 3 }));
    cards.push({ code: "01073", count: 3 }, { code: "01073", count: 1 });
    const refusal = deckSaveRefusal(codes, cards, facts, []);
    expect(refusal).toEqual({
      cardCode: "01073",
      cardName: "Gandalf",
      rule: "At most three copies.",
    });
  });

  // A player objective is put into play from outside the deck (alep.faq-player-objectives), as a contract is: 49 cards and Keep It Secret are 49 of 50.
  it("does not count a player objective toward the minimum", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 49);
    facts.set("307021", card({ name: "Keep It Secret", typeCode: "player-objective", sphereCode: "neutral", deckLimit: 1 }));
    expect(deckSaveRefusal(codes, [...cards, { code: "307021", count: 1 }], facts)?.rule).toBe("At least 50 cards.");
    const full = fill(facts, 50);
    expect(deckSaveRefusal(codes, [...full, { code: "307021", count: 1 }], facts)).toBeNull();
  });

  it("refuses two copies when deck_limit is 1", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 48);
    facts.set("once", card({ name: "Unique Ally", typeCode: "ally", deckLimit: 1 }));
    cards.push({ code: "once", count: 2 });
    expect(deckSaveRefusal(codes, cards, facts)?.rule).toBe("Deck limit is 1.");
  });

  it("saves three copies of a unique card when deck_limit is 3", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "lore"]);
    const cards = fill(facts, 47);
    facts.set(
      "01073",
      card({ name: "Gandalf", typeCode: "ally", sphereCode: "neutral", deckLimit: 3 }),
    );
    cards.push({ code: "01073", count: 3 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("allows a null sphere and a neutral sphere", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 48);
    facts.set("open", card({ name: "Open", typeCode: "event", sphereCode: null }));
    facts.set("neutral", card({ name: "Neutral", typeCode: "event", sphereCode: "neutral" }));
    cards.push({ code: "open", count: 1 }, { code: "neutral", count: 1 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("saves a fellowship-sphere card with no fellowship hero", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "lore"]);
    const cards = fill(facts, 47);
    facts.set(
      "141012",
      card({ name: "Frodo's Intuition", typeCode: "event", sphereCode: "fellowship", deckLimit: 3 }),
    );
    cards.push({ code: "141012", count: 3 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("saves a leadership card with no leadership hero: the sphere matters when it is played (rr.resource-match)", () => {
    const { codes, facts } = heroes(["tactics", "spirit", "lore"]);
    const cards = fill(facts, 49);
    facts.set("lead", card({ name: "Sneak Attack", typeCode: "event", sphereCode: "leadership" }));
    cards.push({ code: "lead", count: 1 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("counts copies by title across printings (rr.deckbuilding)", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 46);
    facts.set("01073", card({ name: "Gandalf", typeCode: "ally", sphereCode: "neutral", deckLimit: 3 }));
    facts.set("131010", card({ name: "Gandalf", typeCode: "ally", sphereCode: "neutral", deckLimit: 3 }));
    cards.push({ code: "01073", count: 3 }, { code: "131010", count: 1 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toEqual({ cardCode: "01073", cardName: "Gandalf", rule: "At most three copies." });
  });

  it("refuses two heroes with the same title", () => {
    const { codes, facts } = heroes(["leadership", "tactics"]);
    facts.set("h9", card({ name: "Hero 0", typeCode: "hero", sphereCode: "lore" }));
    expect(deckSaveRefusal([...codes, "h9"], fill(facts, 50), facts, [])?.rule).toBe("A hero appears once.");
  });

  it("saves a fellowship hero among the three heroes", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "fellowship"]);
    expect(deckSaveRefusal(codes, fill(facts, 50), facts, [])).toBeNull();
  });

  it("does not refuse a card with campaignId when restrictions is empty", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 49);
    facts.set(
      "owned",
      card({
        name: "Boon",
        typeCode: "event",
        sphereCode: "neutral",
        campaignId: "fellowship-of-the-ring",
      }),
    );
    cards.push({ code: "owned", count: 1 });
    expect(deckSaveRefusal(codes, cards, facts, [])).toBeNull();
  });

  it("refuses a trait restriction until a hero has that trait", () => {
    const restricted: DeckRestriction = { cardCode: "c0", kind: "trait", trait: "Hobbit" };
    const without = heroes(["leadership", "tactics", "spirit"], ["Dwarf.", "Hobbiton.", "Noble Hobbit."]);
    const cards = fill(without.facts, 50);
    expect(deckSaveRefusal(without.codes, cards, without.facts, [restricted])?.rule).toBe("Requires a Hobbit hero.");

    const withHobbit = heroes(["leadership", "tactics", "spirit"], ["Hobbit.", null, null]);
    const next = fill(withHobbit.facts, 50);
    expect(deckSaveRefusal(withHobbit.codes, next, withHobbit.facts, [restricted])).toBeNull();
  });

  it("names a missing code and refuses a campaign restriction", () => {
    const { codes, facts } = heroes(["leadership", "tactics", "spirit"]);
    const cards = fill(facts, 50);
    expect(deckSaveRefusal([...codes, "missing"], cards, facts)?.cardName).toBe("missing");

    const restriction: DeckRestriction = { cardCode: "c0", kind: "campaignId" };
    expect(deckSaveRefusal(codes, cards, facts, [restriction])?.rule).toBe("Campaign restriction.");
  });
});
