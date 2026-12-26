import { describe, expect, it, vi } from "vitest";

import { deckFilterCount, deckListFiltered, deckListGroups, deckListHasFanMade, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, deckListLayout, getDeckListView, setDeckListView } from "./list.ts";

const heroes = new Map([
  ["sam", { name: "Sam Gamgee", sphereCode: "leadership", sphereName: "Leadership" }],
  ["merry", { name: "Merry", sphereCode: "tactics" }],
  ["gandalf", { name: "Gandalf", sphereCode: "neutral" }],
  ["eowyn", { name: "Éowyn", sphereCode: "spirit" }],
]);
const decks = [
  { id: "a", name: "Hobbits", heroes: ["sam", "merry"] },
  { id: "b", name: "Wizards", heroes: ["gandalf", "eowyn"] },
  { id: "c", name: "Empty", heroes: [] },
];
const ready = (deck: { id: string }) => deck.id === "a";

describe("filterDecks", () => {
  it("keeps every deck, in order, with no filter", () => {
    expect(filterDecks(decks, emptyDeckListFilter, heroes, ready).map((deck) => deck.id)).toEqual(["a", "b", "c"]);
    expect(deckListFiltered(emptyDeckListFilter)).toBe(false);
  });

  it("searches the deck name and its heroes' names", () => {
    expect(filterDecks(decks, { ...emptyDeckListFilter, query: "wiz" }, heroes, ready).map((deck) => deck.id)).toEqual(["b"]);
    expect(filterDecks(decks, { ...emptyDeckListFilter, query: " sam " }, heroes, ready).map((deck) => deck.id)).toEqual(["a"]);
  });

  it("narrows by readiness and by a hero's sphere", () => {
    expect(filterDecks(decks, { ...emptyDeckListFilter, status: "ready" }, heroes, ready).map((deck) => deck.id)).toEqual(["a"]);
    expect(filterDecks(decks, { ...emptyDeckListFilter, status: "unready" }, heroes, ready).map((deck) => deck.id)).toEqual(["b", "c"]);
    expect(filterDecks(decks, { ...emptyDeckListFilter, sphere: "spirit" }, heroes, ready).map((deck) => deck.id)).toEqual(["b"]);
    expect(deckListFiltered({ ...emptyDeckListFilter, sphere: "spirit" })).toBe(true);
  });
  it("keeps only the starred decks under Favourites, with the other filters", () => {
    const starred = decks.map((deck) => ({ ...deck, favourite: deck.id !== "a" }));
    expect(filterDecks(starred, { ...emptyDeckListFilter, favourites: true }, heroes, ready).map((deck) => deck.id)).toEqual(["b", "c"]);
    expect(filterDecks(starred, { ...emptyDeckListFilter, favourites: true, query: "wiz" }, heroes, ready).map((deck) => deck.id)).toEqual(["b"]);
    expect(filterDecks(decks, { ...emptyDeckListFilter, favourites: true }, heroes, ready)).toEqual([]);
    expect(deckListFiltered({ ...emptyDeckListFilter, favourites: true })).toBe(true);
  });
});

describe("the deck Filter sheet", () => {
  const faces = new Map([
    ["sam", { name: "Sam Gamgee", sphereCode: "leadership", threat: 8, traits: "Hobbit." }],
    ["merry", { name: "Merry", sphereCode: "tactics", threat: 6, traits: "Hobbit." }],
    ["gimli", { name: "Gimli", sphereCode: "tactics", threat: 11, traits: "Dwarf. Noble. Warrior." }],
    ["thorin", { name: "Thorin", sphereCode: "leadership", threat: 12, traits: "Dwarf. Noble." }],
  ]);
  const list = [
    { id: "hobbits", name: "Hobbits", heroes: ["sam", "merry"], cards: [{ code: "stew" }] },
    { id: "dwarves", name: "Dwarves", heroes: ["gimli", "thorin"], cards: [{ code: "axe" }] },
    { id: "empty", name: "Empty", heroes: [] },
  ];
  const ids = (filter: Partial<typeof emptyDeckListFilter>, inactive: ReadonlySet<string> = new Set()) =>
    filterDecks(list, { ...emptyDeckListFilter, ...filter }, faces, () => true, inactive).map((deck) => deck.id);

  it("narrows by starting threat, leaving out a deck with no heroes", () => {
    expect(ids({ threat: { min: null, max: 20 } })).toEqual(["hobbits"]);
    expect(ids({ threat: { min: 20, max: null } })).toEqual(["dwarves"]);
  });

  it("narrows by a trait one of the heroes has", () => {
    expect(ids({ trait: "Dwarf" })).toEqual(["dwarves"]);
    expect(ids({ trait: "Warrior" })).toEqual(["dwarves"]);
  });

  it("keeps with Applied only the decks with no hero or card the app does not apply", () => {
    expect(ids({ applied: true }, new Set(["axe"]))).toEqual(["hobbits", "empty"]);
    expect(ids({ applied: true }, new Set(["merry"]))).toEqual(["dwarves", "empty"]);
  });

  it("lists the choices, and counts the sheet's fields on the Filter button", () => {
    expect(deckListThreats(list, faces)).toEqual([14, 23]);
    expect(deckListTraits(list, faces)).toEqual(["Dwarf", "Hobbit", "Noble", "Warrior"]);
    expect(deckFilterCount({ ...emptyDeckListFilter, sphere: "lore" })).toBe(0);
    // A small phone's sheet holds the sphere and the source too.
    expect(deckFilterCount({ ...emptyDeckListFilter, sphere: "lore", source: "official", trait: "Dwarf" }, true)).toBe(3);
    expect(deckFilterCount({ ...emptyDeckListFilter, threat: { min: null, max: 30 }, trait: "Dwarf", applied: true })).toBe(3);
    expect(deckListFiltered({ ...emptyDeckListFilter, applied: true })).toBe(true);
  });
});

describe("deckListSpheres", () => {
  it("lists the heroes' spheres in the game's order", () => {
    expect(deckListSpheres(decks, heroes).map((sphere) => sphere.code)).toEqual(["leadership", "tactics", "spirit", "neutral"]);
    expect(deckListSpheres(decks, heroes)[0]).toEqual({ code: "leadership", name: "Leadership" });
  });
});

describe("deck list view", () => {
  it("starts on Cards and keeps the choice", () => {
    expect(getDeckListView()).toBe("Cards");
    setDeckListView("List");
    expect(getDeckListView()).toBe("List");
  });
});

describe("deckListLayout", () => {
  it("is one full-width column of covers on a phone, at any scale", () => {
    expect(deckListLayout(342, "compact", "Cards")).toEqual({ columns: 1, inset: 0 });
    expect(deckListLayout(900, "compact", "Cards", 0.9)).toEqual({ columns: 1, inset: 0 });
    expect(deckListLayout(342, "compact", "List")).toEqual({ columns: 1, inset: 0 });
  });

  it("is a grid of covers in a wider window", () => {
    expect(deckListLayout(690, "medium", "Cards").columns).toBe(2);
    expect(deckListLayout(1000, "expanded", "Cards").columns).toBe(3);
    // At Large the same window holds fewer, since a cover keeps its share of the screen.
    expect(deckListLayout(690, "medium", "Cards", 1.15).columns).toBe(1);
  });

  it("centres the list view's rows in a reading column", () => {
    expect(deckListLayout(1000, "expanded", "List")).toEqual({ columns: 1, inset: 180 });
    expect(deckListLayout(690, "medium", "List").inset).toBe(25);
  });
});

describe("the source filter", () => {
  const facts = new Map([
    ["sam", { name: "Sam", sphereCode: "leadership" }],
    ["fan", { name: "Fan hero", sphereCode: "spirit", origin: "alep" }],
  ]);
  const list = [
    { id: "o", name: "Official", heroes: ["sam"] },
    { id: "f", name: "Fan", heroes: ["fan"] },
    { id: "m", name: "Mixed", heroes: ["sam"], cards: [{ code: "fan", count: 1 }] },
  ];
  it("keeps the decks with no fan-made card, or the ones with some", () => {
    expect(filterDecks(list, { ...emptyDeckListFilter, source: "official" }, facts, ready).map((deck) => deck.id)).toEqual(["o"]);
    expect(filterDecks(list, { ...emptyDeckListFilter, source: "fan-made" }, facts, ready).map((deck) => deck.id)).toEqual(["f", "m"]);
    expect(deckListFiltered({ ...emptyDeckListFilter, source: "fan-made" })).toBe(true);
  });

  it("offers the source chips only where the app offers fan-made content and a deck holds a fan-made card", () => {
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    expect(deckListHasFanMade(list, facts)).toBe(true);
    expect(deckListHasFanMade(list.filter((deck) => deck.id === "o"), facts)).toBe(false);
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "");
    expect(deckListHasFanMade(list, facts)).toBe(false);
    vi.unstubAllEnvs();
  });
});

describe("deckListGroups", () => {
  const titles = (shown: { id: string; favourite?: boolean }[]) => deckListGroups(shown).map((item) => (item.kind === "heading" ? item.title : item.deck.id));

  it("heads the favourites and the other decks while both show", () => {
    expect(titles([{ id: "a", favourite: true }, { id: "b", favourite: true }, { id: "c" }, { id: "d", favourite: false }])).toEqual(["Favourites", "a", "b", "Other decks", "c", "d"]);
  });

  it("has no heading with one group only", () => {
    expect(titles([{ id: "a" }, { id: "b" }])).toEqual(["a", "b"]);
    expect(titles([{ id: "a", favourite: true }])).toEqual(["a"]);
    expect(titles([])).toEqual([]);
  });
});
