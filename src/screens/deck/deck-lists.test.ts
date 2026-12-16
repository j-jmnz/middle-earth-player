// The deck lists (src/screens/deck/deck-lists.ts): a deck is in one list at most, a bad row is no lists, and a deleted list shows every deck.
import { describe, expect, it } from "vitest";

import { addDeckList, decksInList, listOfDeck, moveDeckToList, NO_DECK_LISTS, openDeckList, parseDeckLists, removeDeckList, deckListsRow } from "./deck-lists";

const decks = [{ id: "d1" }, { id: "d2" }, { id: "d3" }];

describe("deck lists", () => {
  it("moves a deck into one list and out of the others", () => {
    let state = addDeckList(addDeckList(NO_DECK_LISTS, "l1", "Progression", "c2"), "l2", "Saga", null);
    expect(state.open).toBe("l2");
    state = moveDeckToList(state, "d1", "l1");
    state = moveDeckToList(state, "d1", "l2");
    expect(listOfDeck(state, "d1")?.id).toBe("l2");
    expect(decksInList(decks, state, "l1")).toEqual([]);
    expect(decksInList(decks, state, "l2")).toEqual([{ id: "d1" }]);
    expect(decksInList(decks, state, null)).toBe(decks);
    state = moveDeckToList(state, "d1", null);
    expect(listOfDeck(state, "d1")).toBeNull();
    expect(moveDeckToList(state, "d2", "gone")).toBe(state);
  });

  it("shows every deck once the open list is deleted", () => {
    let state = moveDeckToList(addDeckList(NO_DECK_LISTS, "l1", "Progression", null), "d2", "l1");
    state = removeDeckList(state, "l1");
    expect(state).toEqual(NO_DECK_LISTS);
    expect(openDeckList(state, "l1")).toBe(state);
  });

  it("reads its saved row back, and a bad row as no lists", () => {
    const state = moveDeckToList(addDeckList(NO_DECK_LISTS, "l1", "Progression", "c2"), "d3", "l1");
    expect(parseDeckLists(JSON.parse(JSON.stringify(deckListsRow(state))))).toEqual(state);
    expect(parseDeckLists("nonsense")).toEqual(NO_DECK_LISTS);
    // A deck in two lists stays in the first; a blank name, a repeated id and an unknown open list are dropped.
    expect(
      parseDeckLists({
        lists: [
          { id: "a", name: "A", decks: ["d1"] },
          { id: "b", name: "B", decks: ["d1", "d2"] },
          { id: "b", name: "Again", decks: [] },
          { id: "c", name: " ", decks: [] },
        ],
        open: "c",
      }),
    ).toEqual({
      lists: [
        { id: "a", name: "A", collection: null, decks: ["d1"] },
        { id: "b", name: "B", collection: null, decks: ["d2"] },
      ],
      open: null,
    });
  });
});
