// The ready decks a progression offers (progression/ready-decks.ts) and the way a new deck comes back to the seat that asked for it (deck-handoff.ts).
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { loadCards } from "../../../scripts/data/load-cards";
import { DATA_DIR } from "../../../scripts/data/paths";
import { progressionPath } from "../../campaign/progression/paths";
import { deckInPool, poolOf, progressionCollection } from "../../campaign/progression/pool";
import { collectionPacks } from "../collection/sets";
import { deckListsStore } from "../deck/deck-lists-store";
import { NO_DECK_LISTS } from "../deck/deck-lists";
import { listDecks } from "../deck/store";
import { addReadyDeck, coreDecks, deckOffers, readyDecks } from "./ready-decks";
import { answerWithDeck, askForDeck, takeDeck } from "./deck-handoff";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

afterEach(() => {
  deckListsStore.getState().hydrate(NO_DECK_LISTS);
});

// The pool at the first step of the original path.
const CORE = new Set(["Core"]);

describe("the Core Set decks", () => {
  it("are the four decks the Learn to Play prints", () => {
    expect(coreDecks().map((deck) => deck.name)).toEqual(["Leadership Deck", "Tactics Deck", "Spirit Deck", "Lore Deck"]);
    for (const deck of coreDecks()) expect(deck.heroes).toHaveLength(3);
  });

  it("are offered until the list holds a deck of the same name", () => {
    expect(deckOffers([], CORE)).toHaveLength(4);
    expect(deckOffers([{ name: "Tactics Deck" }, { name: "My deck" }], CORE).map((deck) => deck.name)).toEqual(["Leadership Deck", "Spirit Deck", "Lore Deck"]);
  });

  it("are copied into the progression's list one at a time", () => {
    const user = openUser();
    deckListsStore.getState().add("list-1", "Progression", null, false);
    const spirit = coreDecks()[2];
    if (!spirit) throw new Error("no Spirit deck");
    const id = addReadyDeck(user, spirit, "list-1");
    expect(listDecks(user).map((deck) => deck.name)).toEqual(["Spirit Deck"]);
    expect(deckListsStore.getState().lists[0]?.decks).toEqual([id]);
    expect(deckOffers(listDecks(user), CORE).map((deck) => deck.name)).toEqual(["Leadership Deck", "Tactics Deck", "Lore Deck"]);
  });
});

describe("the Starter Decks", () => {
  const path = progressionPath("repackaged");
  const printed = new Map(loadCards(DATA_DIR).map((card) => [card.code, card.printings.map((printing) => printing.pack)]));
  const packsOf = (code: string) => printed.get(code);
  const poolAt = (step: string) => new Set(poolOf(path, step, true));

  it("are offered, before the Core Set decks, once the pool holds their packs", () => {
    expect(readyDecks(poolAt("revised-core-set"))).toEqual(coreDecks());
    const offers = deckOffers([], poolAt("angmar-awakened"));
    expect(offers.map((deck) => deck.name)).toEqual(["Dwarves of Durin", "Elves of Lórien", "Defenders of Gondor", "Riders of Rohan", ...coreDecks().map((deck) => deck.name)]);
  });

  it("hold no card from outside the pool that offers them, and nor do the Core Set decks at the first step", () => {
    for (const [step, count] of [["revised-core-set", 4], ["angmar-awakened", 8]] as const) {
      const offers = deckOffers([], poolAt(step));
      expect(offers).toHaveLength(count);
      for (const deck of offers) expect(deckInPool(deck.heroes, deck.cards.map((card) => card.code), poolAt(step), packsOf), deck.name).toEqual([]);
    }
  });

  it("are read from a progression's collection the same way: a pack the Collection lists is not owned before its step", () => {
    const before = progressionCollection({ id: "p", name: "P" }, path, "revised-core-set", true, false, collectionPacks()).notOwned;
    expect(before).toEqual(expect.arrayContaining(["DoD", "EoL", "DoG", "RoR"]));
  });
});

describe("a deck built for a seat", () => {
  it("goes back to the seat of the progression that asked, once", () => {
    askForDeck("progression-1", 1);
    answerWithDeck("deck-9");
    expect(takeDeck("progression-2")).toBeNull();
    expect(takeDeck("progression-1")).toEqual({ seat: 1, deckId: "deck-9" });
    expect(takeDeck("progression-1")).toBeNull();
  });

  it("is not handed over when the player saved none, and a later Save answers no closed ask", () => {
    askForDeck("progression-1", 0);
    expect(takeDeck("progression-1")).toBeNull();
    answerWithDeck("deck-9");
    expect(takeDeck("progression-1")).toBeNull();
  });

  it("keeps the first deck saved for an ask", () => {
    askForDeck("progression-1", 0);
    answerWithDeck("deck-1");
    answerWithDeck("deck-2");
    expect(takeDeck("progression-1")).toEqual({ seat: 0, deckId: "deck-1" });
  });
});
