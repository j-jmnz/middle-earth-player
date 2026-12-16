// The deck lists in user.db (src/screens/deck/deck-lists-store.ts): no row is no lists, each change is written back, and a deck reads
// the collection its list names, or the active one.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { parseCollections } from "../../catalog/collections";
import { collectionStore } from "../collection/store";
import { NO_DECK_LISTS, listOfDeck } from "./deck-lists";
import { bindDeckLists, deckCollectionId, deckListsStore, placeNewDeck, readDeckLists } from "./deck-lists-store";
import { NEW_DECK_ID } from "./draft";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, user: drizzle(sqlite) };
}

afterEach(() => {
  deckListsStore.getState().hydrate(NO_DECK_LISTS);
  collectionStore.getState().hydrate(parseCollections(null));
});

describe("deck lists in user.db", () => {
  it("has no lists with no row, and writes each change back", () => {
    const { user } = openUser();
    const warnings: string[] = [];
    const stop = bindDeckLists(user, (message) => warnings.push(message));
    expect(deckListsStore.getState().lists).toEqual([]);
    deckListsStore.getState().add("l1", "Progression", "c2");
    placeNewDeck("deck-a");
    deckListsStore.getState().setOpen(null);
    placeNewDeck("deck-b");
    expect(readDeckLists(user)).toEqual({ lists: [{ id: "l1", name: "Progression", collection: "c2", decks: ["deck-a"] }], open: null });
    placeNewDeck("deck-b", "l1");
    expect(listOfDeck(readDeckLists(user), "deck-b")?.id).toBe("l1");
    stop();
    expect(warnings).toEqual([]);
  });

  it("reads a list's collection, or the active one when it names none or one that is gone", () => {
    collectionStore.getState().add("c2", "Progression", ["HfG"]);
    collectionStore.getState().choose("main");
    deckListsStore.getState().add("l1", "Progression", "c2");
    deckListsStore.getState().move("deck-a", "l1");
    const deckCollection = (deck: string) => deckCollectionId(deckListsStore.getState(), collectionStore.getState(), deck);
    expect(deckCollection("deck-a")).toBe("c2");
    expect(deckCollection("deck-b")).toBe("main");
    // A deck not saved yet reads the open list's collection; with no list open, the active one.
    expect(deckCollection(NEW_DECK_ID)).toBe("c2");
    deckListsStore.getState().setOpen(null);
    expect(deckCollection(NEW_DECK_ID)).toBe("main");
    collectionStore.getState().remove("c2");
    expect(deckCollection("deck-a")).toBe("main");
  });
});
