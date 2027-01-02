// Begin on the setup screen (begin.ts): the progression, its deck list and the quest the briefing opens on.
import { afterEach, describe, expect, it } from "vitest";

import { progressionCollectionId } from "../../campaign/progression/pool";
import { progressionStore } from "../data/progression-store";
import { deckListsStore } from "../deck/deck-lists-store";
import { NO_DECK_LISTS } from "../deck/deck-lists";
import { begin, tryBegin } from "./begin";

afterEach(() => {
  progressionStore.getState().hydrate([]);
  deckListsStore.getState().hydrate(NO_DECK_LISTS);
});

describe("Begin", () => {
  it("makes the progression and an empty list that reads its pool, and opens the first quest", () => {
    const made = begin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "pack", start: null });
    expect(made.scenarioId).toBe("passage-through-mirkwood");
    expect(made.progression).toMatchObject({ name: "Progression", path: "original", sagas: true, start: "core-set", skipped: [] });
    const list = deckListsStore.getState().lists.find((item) => item.id === made.progression.deckList);
    expect(list).toMatchObject({ name: "Progression", collection: progressionCollectionId(made.progression.id), decks: [] });
    // The deck list shown on the Decks tab stays where it was.
    expect(deckListsStore.getState().open).toBeNull();
  });

  it("names the next progression Progression 2", () => {
    begin({ sagas: false, mirkwoodFirst: false, nightmare: false, cards: "pack", start: null });
    expect(begin({ sagas: false, mirkwoodFirst: false, nightmare: false, cards: "pack", start: null }).progression.name).toBe("Progression 2");
    expect(deckListsStore.getState().lists.map((item) => item.name)).toEqual(["Progression", "Progression 2"]);
  });

  it("keeps the choice of how the cards of a cycle open", () => {
    expect(begin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "cycle", start: null }).progression.cards).toBe("cycle");
    expect(begin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "pack", start: null }).progression.cards).toBe("pack");
  });

  it("follows the path with The Dark of Mirkwood after the Core Set when chosen", () => {
    const made = begin({ sagas: true, mirkwoodFirst: true, nightmare: false, cards: "pack", start: null });
    expect(made.progression).toMatchObject({ path: "original-mirkwood", start: "core-set" });
    expect(made.scenarioId).toBe("passage-through-mirkwood");
    expect(begin({ sagas: true, mirkwoodFirst: true, nightmare: false, cards: "pack", start: "the-dark-of-mirkwood" }).scenarioId).toBe("the-oath");
  });

  it("begins at a later step: its first quest opens and the steps before it are skipped", () => {
    const made = begin({ sagas: false, mirkwoodFirst: false, nightmare: false, cards: "pack", start: "khazad-dum" });
    expect(made.progression.start).toBe("khazad-dum");
    expect(made.scenarioId).not.toBe("passage-through-mirkwood");
  });

  it("begins at a Nightmare step with its first quest at Nightmare", () => {
    const made = begin({ sagas: true, mirkwoodFirst: false, nightmare: true, cards: "pack", start: "nightmare-core-set" });
    expect(made.progression).toMatchObject({ path: "original-nightmare", start: "nightmare-core-set" });
    expect(made).toMatchObject({ scenarioId: "passage-through-mirkwood", nightmare: true });
    // With the switch on and no later start, the first quest is the Core Set's, at Easy or Normal.
    expect(begin({ sagas: true, mirkwoodFirst: true, nightmare: true, cards: "pack", start: null })).toMatchObject({ nightmare: false, progression: { path: "original-mirkwood-nightmare" } });
  });

  it("saves nothing for a start the path cannot play (a fan-made step while fan-made content is off), and a later try works", () => {
    expect(() => begin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "pack", start: "children-of-eorl" })).toThrow("no quest to play");
    expect(tryBegin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "pack", start: "children-of-eorl" })).toBeNull();
    expect(progressionStore.getState().progressions).toEqual([]);
    expect(deckListsStore.getState().lists).toEqual([]);
    const again = tryBegin({ sagas: true, mirkwoodFirst: false, nightmare: false, cards: "pack", start: null });
    expect(again?.scenarioId).toBe("passage-through-mirkwood");
    expect(progressionStore.getState().progressions).toHaveLength(1);
  });
});
