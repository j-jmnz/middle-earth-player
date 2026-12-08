import { describe, expect, it } from "vitest";

import { prebuiltDecks } from "./import.ts";
import type { DeckSaveCard } from "../../catalog/deck-save.ts";
import { casualWouldHelp, deckMinimum, isPrintedList, seatMinimum } from "./minimum.ts";

// docs/brief.md, Deckbuilding: 50 cards (rr.deckbuilding), 30 with Casual deck size on, and none for a list an official product prints.
const core = prebuiltDecks().find((deck) => deck.id === "core-leadership");
if (!core) throw new Error("No core-leadership pre-built deck");
const own = { heroes: ["01001"], cards: [{ code: "01013", count: 3 }] };

describe("deckMinimum", () => {
  it("is 50, or 30 with the setting on, for a deck the player built", () => {
    expect(deckMinimum(own, false)).toBe(50);
    expect(deckMinimum(own, true)).toBe(30);
  });

  it("is none for a deck equal to a printed list, whatever the order of its rows", () => {
    expect(core.cards.reduce((sum, card) => sum + card.count, 0)).toBe(47);
    expect(deckMinimum(core, false)).toBe(0);
    expect(isPrintedList({ heroes: [...core.heroes].reverse(), cards: [...core.cards].reverse() })).toBe(true);
  });

  it("is the player's own deck again once a card or a hero changes", () => {
    const [first, ...rest] = core.cards;
    if (!first) throw new Error("The deck has no card");
    expect(deckMinimum({ heroes: core.heroes, cards: [{ ...first, count: first.count - 1 }, ...rest] }, false)).toBe(50);
    expect(deckMinimum({ heroes: core.heroes, cards: [...core.cards, { code: "01074", count: 1 }] }, true)).toBe(30);
    expect(deckMinimum({ heroes: core.heroes.slice(1), cards: core.cards }, false)).toBe(50);
  });
});

describe("casualWouldHelp", () => {
  const fact = (name: string, typeCode: string): DeckSaveCard => ({ name, typeCode, sphereCode: "lore", deckLimit: 3, deckLegal: true, traits: null });
  const faces = new Map<string, DeckSaveCard>([["h1", fact("Hero", "hero")]]);
  const cards = Array.from({ length: 17 }, (_, at) => {
    faces.set(`a${at}`, fact(`Ally ${at}`, "ally"));
    return { code: `a${at}`, count: 3 };
  });
  const deck = (count: number, heroes: string[] = ["h1"]) => ({ name: "x", heroes, cards: cards.slice(0, count) });

  it("is true only while the setting is off and the 50 card minimum is the one rule a deck of 30 or more breaks", () => {
    expect(casualWouldHelp(deck(10), faces, false)).toBe(true);
    expect(casualWouldHelp(deck(16), faces, false)).toBe(true);
    // Ready already, on already, under 30, or short of a hero: the setting changes nothing there.
    expect(casualWouldHelp(deck(17), faces, false)).toBe(false);
    expect(casualWouldHelp(deck(10), faces, true)).toBe(false);
    expect(casualWouldHelp(deck(9), faces, false)).toBe(false);
    expect(casualWouldHelp(deck(10, []), faces, false)).toBe(false);
  });
});

describe("seatMinimum", () => {
  it("names only a minimum under 50, so a loadout of a full deck is stored as before", () => {
    expect(seatMinimum(own, false)).toEqual({});
    expect(seatMinimum(undefined, true)).toEqual({});
    expect(seatMinimum(own, true)).toEqual({ minimum: 30 });
    expect(seatMinimum(core, false)).toEqual({ minimum: 0 });
  });
});
