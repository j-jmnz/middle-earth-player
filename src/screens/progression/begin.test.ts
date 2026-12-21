// Begin on the setup screen (begin.ts): the progression, its deck list, the copy of the chosen deck and the quest the briefing opens on.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { progressionCollectionId } from "../../campaign/progression/pool";
import { progressionStore } from "../data/progression-store";
import { deckListsStore } from "../deck/deck-lists-store";
import { NO_DECK_LISTS } from "../deck/deck-lists";
import { listDecks } from "../deck/store";
import { begin, firstDecks, tryBegin } from "./begin";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

afterEach(() => {
  progressionStore.getState().hydrate([]);
  deckListsStore.getState().hydrate(NO_DECK_LISTS);
});

describe("the first decks", () => {
  it("are the Core Set's four decks, as the Learn to Play prints them", () => {
    expect(firstDecks().map((deck) => deck.name)).toEqual(["Leadership Deck", "Tactics Deck", "Spirit Deck", "Lore Deck"]);
    for (const deck of firstDecks()) expect(deck.heroes).toHaveLength(3);
  });
});

describe("Begin", () => {
  it("makes the progression and a list that reads its pool, copies the deck into it and opens the first quest", () => {
    const user = openUser();
    const deck = firstDecks()[0] ?? null;
    const made = begin(user, { sagas: true, start: null, deck });
    expect(made.scenarioId).toBe("passage-through-mirkwood");
    expect(made.progression).toMatchObject({ name: "Progression", path: "original", sagas: true, start: "core-set", skipped: [] });
    const list = deckListsStore.getState().lists.find((item) => item.id === made.progression.deckList);
    expect(list).toMatchObject({ name: "Progression", collection: progressionCollectionId(made.progression.id) });
    expect(made.deckId).not.toBeNull();
    expect(list?.decks).toEqual([made.deckId]);
    const saved = listDecks(user);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: "Leadership Deck", heroes: deck?.heroes });
    // The deck list shown on the Decks tab stays where it was.
    expect(deckListsStore.getState().open).toBeNull();
  });

  it("makes no deck for Build my own, and names the next progression Progression 2", () => {
    const user = openUser();
    begin(user, { sagas: false, start: null, deck: null });
    const second = begin(user, { sagas: false, start: null, deck: null });
    expect(second.deckId).toBeNull();
    expect(second.progression.name).toBe("Progression 2");
    expect(listDecks(user)).toEqual([]);
    expect(deckListsStore.getState().lists.map((item) => item.name)).toEqual(["Progression", "Progression 2"]);
  });

  it("begins at a later step: its first quest opens and the steps before it are skipped", () => {
    const made = begin(openUser(), { sagas: false, start: "khazad-dum", deck: null });
    expect(made.progression.start).toBe("khazad-dum");
    expect(made.scenarioId).not.toBe("passage-through-mirkwood");
  });

  it("saves nothing for a start the path cannot play (a fan-made step while fan-made content is off), and a later try works", () => {
    const user = openUser();
    const deck = firstDecks()[0] ?? null;
    expect(() => begin(user, { sagas: true, start: "children-of-eorl", deck })).toThrow("no quest to play");
    expect(tryBegin(user, { sagas: true, start: "children-of-eorl", deck })).toBeNull();
    expect(progressionStore.getState().progressions).toEqual([]);
    expect(deckListsStore.getState().lists).toEqual([]);
    expect(listDecks(user)).toEqual([]);
    const again = tryBegin(user, { sagas: true, start: null, deck });
    expect(again?.scenarioId).toBe("passage-through-mirkwood");
    expect(progressionStore.getState().progressions).toHaveLength(1);
  });
});
