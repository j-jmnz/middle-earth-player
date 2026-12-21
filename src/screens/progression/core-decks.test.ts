// The Core Set decks a progression offers (core-decks.ts) and the way a new deck comes back to the seat that asked for it (deck-handoff.ts).
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { deckListsStore } from "../deck/deck-lists-store";
import { NO_DECK_LISTS } from "../deck/deck-lists";
import { listDecks } from "../deck/store";
import { addCoreDeck, coreDeckOffers, coreDecks } from "./core-decks";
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

describe("the Core Set decks", () => {
  it("are the four decks the Learn to Play prints", () => {
    expect(coreDecks().map((deck) => deck.name)).toEqual(["Leadership Deck", "Tactics Deck", "Spirit Deck", "Lore Deck"]);
    for (const deck of coreDecks()) expect(deck.heroes).toHaveLength(3);
  });

  it("are offered until the list holds a deck of the same name", () => {
    expect(coreDeckOffers([])).toHaveLength(4);
    expect(coreDeckOffers([{ name: "Tactics Deck" }, { name: "My deck" }]).map((deck) => deck.name)).toEqual(["Leadership Deck", "Spirit Deck", "Lore Deck"]);
  });

  it("are copied into the progression's list one at a time", () => {
    const user = openUser();
    deckListsStore.getState().add("list-1", "Progression", null, false);
    const spirit = coreDecks()[2];
    if (!spirit) throw new Error("no Spirit deck");
    const id = addCoreDeck(user, spirit, "list-1");
    expect(listDecks(user).map((deck) => deck.name)).toEqual(["Spirit Deck"]);
    expect(deckListsStore.getState().lists[0]?.decks).toEqual([id]);
    expect(coreDeckOffers(listDecks(user)).map((deck) => deck.name)).toEqual(["Leadership Deck", "Tactics Deck", "Lore Deck"]);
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
