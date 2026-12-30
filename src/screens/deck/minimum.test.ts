import { describe, expect, it } from "vitest";

import { prebuiltDecks } from "./import.ts";
import { onlineDeckOf, parseOnlineDeck } from "../../campaign/online/deck.ts";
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
    expect(casualWouldHelp(deck(10), faces, false, 50)).toBe(true);
    expect(casualWouldHelp(deck(16), faces, false, 50)).toBe(true);
    // Ready already, on already, under 30, or short of a hero: the setting changes nothing there.
    expect(casualWouldHelp(deck(17), faces, false, 50)).toBe(false);
    expect(casualWouldHelp(deck(10), faces, true, 30)).toBe(false);
    expect(casualWouldHelp(deck(9), faces, false, 50)).toBe(false);
    expect(casualWouldHelp(deck(10, []), faces, false, 50)).toBe(false);
    // A deck with a minimum of its own (a printed list's none, a contract's size) is not pointed to the setting, whatever heroes a seat plays.
    expect(casualWouldHelp(deck(10), faces, false, 0)).toBe(false);
    expect(casualWouldHelp(deck(10), faces, false, 100)).toBe(false);
  });
});

describe("a contract's size", () => {
  // Bond of Friendship (22147): exactly 50 cards. Its size is the deck's minimum with the setting on or off, and for a printed list.
  const BOND = "22147";
  it("wins over the casual minimum and the printed list", () => {
    expect(deckMinimum({ heroes: own.heroes, cards: [...own.cards, { code: BOND, count: 1 }] }, true)).toBe(50);
    expect(deckMinimum({ heroes: core.heroes, cards: [...core.cards, { code: BOND, count: 1 }] }, false)).toBe(50);
    expect(seatMinimum({ heroes: own.heroes, cards: [...own.cards, { code: BOND, count: 1 }] }, true)).toEqual({});
  });
});

describe("seatMinimum", () => {
  it("names only a minimum under 50, so a loadout of a full deck is stored as before", () => {
    expect(seatMinimum(own, false)).toEqual({});
    expect(seatMinimum(undefined, true)).toEqual({});
    expect(seatMinimum(own, true)).toEqual({ minimum: 30 });
    expect(seatMinimum(core, false)).toEqual({ minimum: 0 });
  });

  it("goes to an online table with every pre-built deck", () => {
    for (const deck of prebuiltDecks()) {
      const cards = deck.cards.flatMap(({ code, count }) => Array.from({ length: count }, () => code));
      const sent = onlineDeckOf({ deckId: deck.id, heroes: [...deck.heroes], deck: cards, ...seatMinimum(deck, false) }, null);
      expect(parseOnlineDeck(sent), deck.id).toEqual(sent);
    }
  });
});
