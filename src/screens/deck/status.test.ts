import { describe, expect, it, vi } from "vitest";

import type { DeckSaveCard } from "../../catalog/deck-save";
import { shownNameOf } from "../../play/cards/spanish/card-names.ts";
import { deckButtonCount, deckNote, fanMadeLine, copyDeckName, costCurve, deckCardCount, deckContentsPhrase, deckCountLine, deckLootRule, deckReadiness, sideDeckNote, deckShortLine, deckSizeLine, deckSections, newDeckName, savedDeckName, shortToShow, sphereSplit, startingThreat } from "./status.ts";

function fact(name: string, typeCode: string, deckLimit: number | null = 3): DeckSaveCard {
  return { name, typeCode, sphereCode: "lore", deckLimit, deckLegal: true, traits: null };
}

const facts = new Map<string, DeckSaveCard>([["h1", fact("Bilbo Baggins", "hero", 1)]]);
const allies = Array.from({ length: 17 }, (_, at) => {
  const code = `a${at}`;
  facts.set(code, fact(`Ally ${at}`, "ally"));
  return { code, count: 3 };
});

describe("deckReadiness", () => {
  it("outside a saga, a Fellowship-sphere hero makes the deck not ready (mec109.the-fellowship-sphere)", () => {
    const faces = new Map(facts);
    faces.set("frodo", { name: "Frodo Baggins", typeCode: "hero", sphereCode: "fellowship", deckLimit: null, deckLegal: true, traits: "Ring-bearer" });
    const deck = { name: "x", heroes: ["frodo", "h1"], cards: allies };
    expect(deckReadiness(deck, faces, false)).toEqual({ ready: false, text: "Frodo Baggins: Fellowship heroes only in a saga" });
    expect(deckReadiness(deck, faces).ready).toBe(true);
  });

  it("names the card the refusal is about when two share a title", () => {
    const faces = new Map(facts);
    faces.set("c1", fact("The Burglar's Turn", "contract", 1));
    faces.set("c2", fact("The Burglar's Turn", "contract", 1));
    const shown = shownNameOf(new Map([["c1", "Primero"], ["c2", "Segundo"]]));
    const deck = { name: "x", heroes: ["h1"], cards: [...allies, { code: "c2", count: 2 }] };
    expect(deckReadiness(deck, faces, true, undefined, undefined, shown)).toEqual({ ready: false, text: "Segundo: At most one contract." });
  });

  it("is ready with a hero and fifty cards", () => {
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: allies }, facts)).toEqual({ ready: true, text: "" });
  });

  it("says how many cards a short deck still needs, and when it needs a hero", () => {
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: allies.slice(0, 15) }, facts)).toEqual({ ready: false, text: "Needs 5 more cards" });
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: [...allies.slice(0, 16), { code: "a16", count: 1 }] }, facts)).toEqual({ ready: false, text: "Needs 1 more card" });
    expect(deckReadiness({ name: "x", heroes: [], cards: allies }, facts)).toEqual({ ready: false, text: "Needs a hero" });
    // With a lower minimum (minimum.ts) the same 45 cards are ready, and 27 need three more.
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: allies.slice(0, 15) }, facts, true, 30)).toEqual({ ready: true, text: "" });
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: allies.slice(0, 9) }, facts, true, 30)).toEqual({ ready: false, text: "Needs 3 more cards" });
  });

  it("leaves Encounter cards out of the count it says is missing (hrd.encounter-keyword)", () => {
    // 48 allies and 3 Ranger of the North (09015, Encounter): the deck has 48 cards that count, so it needs 2 more, not 0.
    const faces = new Map(facts);
    faces.set("09015", { ...fact("Ranger of the North", "ally"), sphereCode: "neutral" });
    const deck = { name: "x", heroes: ["h1"], cards: [...allies.slice(0, 16), { code: "09015", count: 3 }] };
    expect(deckCardCount(deck.cards, faces)).toBe(48);
    expect(deckShortLine(deck, faces)).toBe("48 of 50 cards");
    expect(deckReadiness(deck, faces)).toEqual({ ready: false, text: "Needs 2 more cards" });
  });

  it("names the card and the rule for any other refusal", () => {
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards: [...allies, { code: "zz", count: 1 }] }, facts)).toEqual({ ready: false, text: "zz: Not a deck-legal card." });
  });
});

// The Burglar's Turn (22024:A:2) takes its loot deck from the side deck (src/catalog/loot.ts).
describe("a contract's loot deck", () => {
  const faces = new Map(facts);
  faces.set("22024", { ...fact("The Burglar's Turn", "contract", 1), sphereCode: "neutral" });
  const items = Array.from({ length: 15 }, (_, at) => {
    const code = `i${at}`;
    faces.set(code, { ...fact(`Item ${at}`, "attachment"), traits: at % 2 === 0 ? "Item. Armor." : "Artifact." });
    return { code, count: 1 };
  });
  faces.set("weapon", { ...fact("Spear", "attachment"), traits: "Weapon." });
  const deck = (side: { code: string; count: number }[]) => ({ name: "x", heroes: ["h1"], cards: [...allies, { code: "22024", count: 1 }], side });
  const loot = deckLootRule(deck([]).cards);

  it("needs at least 14 different Item or Artifact attachments in the side deck", () => {
    expect(deckReadiness(deck(items.slice(0, 13)), faces)).toEqual({ ready: false, text: "The Burglar's Turn: The side deck needs at least 14 different Item or Artifact attachments for the loot deck (it has 13)." });
    expect(deckReadiness(deck([...items.slice(0, 14), { code: "weapon", count: 2 }]), faces).ready).toBe(true);
    // More than 14: the player leaves the rest out at Setup.
    expect(deckReadiness(deck(items), faces).ready).toBe(true);
  });

  it("says in the editor how much of the loot deck the side deck holds", () => {
    expect(sideDeckNote(loot, items.slice(0, 9), faces)).toBe("The Burglar's Turn takes its loot deck from here: 14 different Item or Artifact attachments, 9 so far.");
    expect(sideDeckNote(loot, items, faces)).toBe("The Burglar's Turn takes its loot deck from here: 14 different Item or Artifact attachments, 15 so far: you leave 1 out at Setup.");
    expect(sideDeckNote(null, [], faces)).toMatch(/^Cards kept with the deck but not in it/);
  });
});

describe("deck lines", () => {
  it("counts heroes and cards against fifty", () => {
    expect(deckCountLine({ heroes: ["h1"], cards: [{ code: "a0", count: 3 }] }, facts)).toBe("1 hero · 3 of 50 cards");
    expect(deckCountLine({ heroes: ["h1", "h2"], cards: allies }, facts)).toBe("2 heroes · 51 cards");
    expect(deckContentsPhrase({ heroes: ["h1"], cards: [{ code: "a0", count: 1 }] })).toBe("1 hero and 1 card");
  });

  it("shows the card count on a cover or row only while the deck is short", () => {
    expect(deckShortLine({ cards: [{ code: "a0", count: 48 }] }, facts)).toBe("48 of 50 cards");
    expect(deckShortLine({ cards: allies }, facts)).toBeNull();
    // Under 50 and not short of its own minimum: the count with why the deck is ready.
    expect(deckSizeLine({ cards: [{ code: "a0", count: 42 }] }, facts, 30)).toBe("42 cards · Casual size");
    expect(deckShortLine({ cards: [{ code: "a0", count: 42 }] }, facts, 30)).toBeNull();
    expect(deckSizeLine({ cards: [{ code: "a0", count: 29 }] }, facts, 30)).toBe("29 of 30 cards");
    expect(deckSizeLine({ cards: [{ code: "a0", count: 47 }] }, facts, 0)).toBe("47 cards · As printed");
    expect(deckSizeLine({ cards: allies }, facts, 30)).toBeNull();
    // A contract's size is the deck's minimum (minimum.ts): 45 of an exact 50 is short, never a casual deck.
    expect(deckSizeLine({ cards: [{ code: "a0", count: 45 }] }, facts, 50)).toBe("45 of 50 cards");
    expect(deckCountLine({ heroes: ["h1"], cards: [{ code: "a0", count: 3 }] }, facts, 30)).toBe("1 hero · 3 of 30 cards");
    expect(deckCountLine({ heroes: ["h1"], cards: [{ code: "a0", count: 47 }] }, facts, 0)).toBe("1 hero · 47 cards, As printed");
    expect(deckCountLine({ heroes: ["h1"], cards: [{ code: "a0", count: 42 }] }, facts, 30)).toBe("1 hero · 42 cards, Casual size");
  });

  // Bond of Friendship (22147) is a contract: it is no deck card, so 49 cards and the contract are 49 of 50, not 50 (#349).
  it("does not count a contract toward the deck's fifty", () => {
    const faces = new Map(facts);
    faces.set("22147", { ...fact("Bond of Friendship", "contract", 1), sphereCode: "neutral" });
    const cards = [...allies.slice(0, 16), { code: "a16", count: 1 }, { code: "22147", count: 1 }];
    expect(deckCardCount(cards, faces)).toBe(49);
    expect(deckShortLine({ cards }, faces)).toBe("49 of 50 cards");
    expect(deckCountLine({ heroes: ["h1"], cards }, faces)).toBe("1 hero · 49 of 50 cards");
  });

  // Keep It Secret (307021) is a player objective: it is put into play from outside the deck (alep.faq-player-objectives), so it is no deck card either.
  it("does not count a player objective toward the deck's fifty", () => {
    const faces = new Map(facts);
    faces.set("307021", { ...fact("Keep It Secret", "player-objective", 1), sphereCode: "neutral" });
    const cards = [...allies.slice(0, 16), { code: "a16", count: 1 }, { code: "307021", count: 1 }];
    expect(deckCardCount(cards, faces)).toBe(49);
    expect(deckShortLine({ cards }, faces)).toBe("49 of 50 cards");
    expect(deckReadiness({ name: "x", heroes: ["h1"], cards }, faces).ready).toBe(false);
  });

  it("shows the count on a cover or row unless the words already say how many cards the deck needs", () => {
    expect(shortToShow("48 of 50 cards", { ready: false, text: "Needs 2 more cards" })).toBeNull();
    expect(shortToShow("49 of 50 cards", { ready: false, text: "Needs 1 more card" })).toBeNull();
    expect(shortToShow("48 of 50 cards", { ready: false, text: "Needs a hero" })).toBe("48 of 50 cards");
    expect(shortToShow("48 of 50 cards", { ready: true, text: "" })).toBe("48 of 50 cards");
    expect(shortToShow(null, { ready: false, text: "Needs 2 more cards" })).toBeNull();
  });

  it("adds the heroes' threat, and has none while a hero's threat is unknown", () => {
    const threats = new Map([["h1", { threat: 9 }], ["h2", { threat: 10 }]]);
    expect(startingThreat(["h1", "h2"], threats)).toBe(19);
    expect(startingThreat(["h1", "h3"], threats)).toBeNull();
    expect(startingThreat([], threats)).toBeNull();
  });
});

describe("deckSections", () => {
  it("groups the cards by type under a heading with its count, each group by name", () => {
    const rows = deckSections([
      { code: "e1", count: 2, name: "Test of Will", typeCode: "event" },
      { code: "a2", count: 1, name: "Gandalf", typeCode: "ally" },
      { code: "a1", count: 3, name: "Faramir", typeCode: "ally" },
      { code: "t1", count: 1, name: "Steward of Gondor", typeCode: "attachment" },
      { code: "x1", count: 1, name: "x1", typeCode: null },
    ]);
    expect(rows.map((row) => (row.kind === "type" ? `${row.title} · ${row.count}` : row.kind === "card" ? row.card.name : "empty"))).toEqual([
      "Allies · 4",
      "Faramir",
      "Gandalf",
      "Attachments · 1",
      "Steward of Gondor",
      "Events · 2",
      "Test of Will",
      "Other cards · 1",
      "x1",
    ]);
  });

  it("heads a player objective as Player objectives after the contracts, not under Other cards", () => {
    const rows = deckSections([
      { code: "o1", count: 1, name: "Keep It Secret", typeCode: "player-objective" },
      { code: "c1", count: 1, name: "Bond of Friendship", typeCode: "contract" },
      { code: "s1", count: 1, name: "Quest", typeCode: "player-side-quest" },
    ]);
    expect(rows.filter((row) => row.kind === "type").map((row) => row.title)).toEqual(["Allies", "Attachments", "Events", "Contracts", "Player objectives", "Side quests"]);
  });

  it("always heads allies, attachments and events, with an empty row for a type the deck lacks", () => {
    const rows = deckSections([{ code: "e1", count: 2, name: "Test of Will", typeCode: "event" }]);
    expect(rows.map((row) => (row.kind === "card" ? row.card.name : `${row.kind} ${row.title}`))).toEqual([
      "type Allies",
      "empty Allies",
      "type Attachments",
      "empty Attachments",
      "type Events",
      "Test of Will",
    ]);
  });
});

describe("deck names", () => {
  it("numbers a new deck's name and a copy's name when it is taken", () => {
    expect(newDeckName([])).toBe("New deck");
    expect(newDeckName(["New deck", "new deck 2"])).toBe("New deck 3");
    expect(copyDeckName("Hobbits", ["Hobbits"])).toBe("Hobbits copy");
    expect(copyDeckName("Hobbits", ["Hobbits", "Hobbits copy"])).toBe("Hobbits copy 2");
  });

  it("saves an empty name as a New deck name", () => {
    expect(savedDeckName("  Hobbits ", [])).toBe("Hobbits");
    expect(savedDeckName("  ", ["New deck"])).toBe("New deck 2");
  });
});

describe("deck curve and spheres", () => {
  const faces = new Map([
    ["a", { cost: "0", sphereCode: "lore", sphereName: "Lore" }],
    ["b", { cost: "2", sphereCode: "tactics", sphereName: "Tactics" }],
    ["c", { cost: "6", sphereCode: "lore", sphereName: "Lore" }],
    ["d", { cost: "X", sphereCode: "neutral", sphereName: "Neutral" }],
  ]);

  it("counts copies at each cost, folds 5 and over, and leaves X off the curve", () => {
    const curve = costCurve(
      [
        { code: "a", count: 3 },
        { code: "b", count: 2 },
        { code: "c", count: 1 },
        { code: "d", count: 2 },
      ],
      faces,
    );
    expect(curve.counts).toEqual([3, 0, 2, 0, 0, 1]);
    expect(curve.average).toBe(1.7);
    expect(costCurve([], faces).average).toBeNull();
  });

  it("splits the cards by sphere, largest first", () => {
    expect(
      sphereSplit(
        [
          { code: "a", count: 3 },
          { code: "b", count: 2 },
          { code: "c", count: 1 },
        ],
        faces,
      ).map((entry) => [entry.code, entry.count]),
    ).toEqual([
      ["lore", 4],
      ["tactics", 2],
    ]);
  });

  it("leaves a contract and a player objective out of the sphere split", () => {
    const withTypes = new Map<string, { sphereCode: string | null; sphereName: string | null; typeCode: string }>([
      ["e", { sphereCode: "neutral", sphereName: "Neutral", typeCode: "event" }],
      ["o", { sphereCode: "neutral", sphereName: "Neutral", typeCode: "player-objective" }],
      ["c", { sphereCode: "neutral", sphereName: "Neutral", typeCode: "contract" }],
    ]);
    const split = sphereSplit([{ code: "e", count: 2 }, { code: "o", count: 1 }, { code: "c", count: 1 }], withTypes);
    expect(split.map((entry) => [entry.code, entry.count])).toEqual([["neutral", 2]]);
  });
});

describe("fan-made cards in a deck", () => {
  const faces = new Map([["f1", { origin: "alep" }], ["f2", { origin: "alep" }], ["o1", { origin: null }]]);

  it("counts the copies, heroes included, and words the line", () => {
    expect(fanMadeLine({ heroes: ["f1"], cards: [{ code: "f2", count: 2 }, { code: "o1", count: 3 }] }, faces)).toBe("3 fan-made cards from A Long-extended Party");
    expect(fanMadeLine({ heroes: ["f1"], cards: [] }, faces)).toBe("1 fan-made card from A Long-extended Party");
    expect(fanMadeLine({ heroes: [], cards: [{ code: "o1", count: 3 }] }, faces)).toBeNull();
  });

  it("says the note under a deck in a list: the fan-made cards only where the app offers them", () => {
    const deck = { heroes: ["f1"], cards: [{ code: "f2", count: 2 }] };
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    expect(deckNote(deck, faces, new Set())).toBe("3 fan-made cards from A Long-extended Party");
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "");
    expect(deckNote(deck, faces, new Set())).toBeNull();
    vi.unstubAllEnvs();
  });
});

describe("deckButtonCount", () => {
  it("counts against the deck's minimum, and alone for a printed list, which has none", () => {
    expect(deckButtonCount(12, 50)).toBe("12 / 50");
    expect(deckButtonCount(47, 0)).toBe("47");
  });
});
