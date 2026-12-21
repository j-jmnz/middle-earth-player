// Begin on the progression setup screen (docs/brief.md, Progression): makes the progression and its deck list, copies the chosen deck into the list, and says which quest the briefing opens on.
// The list names the progression's computed collection, so the deck editor reads the pool of its time (src/screens/collection/collections.ts, collectionOf).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { progressionPaths } from "../../campaign/progression/paths";
import { progressionCollectionId } from "../../campaign/progression/pool";
import { addProgression, nextProgressionName, type Progression } from "../../campaign/progression/row";
import { newId } from "../collection/collections";
import { writeDeck } from "../deck/store";
import { deckListsStore } from "../deck/deck-lists-store";
import { prebuiltDecks } from "../deck/import";
import { fanMadeOn } from "./computed";
import { progressionProgress } from "./progress";
import { progressionStore } from "../data/progression-store";

/** The Core Set's four decks, as the Learn to Play prints them: the choices of the first deck. */
export function firstDecks(): readonly PrebuiltDeck[] {
  return prebuiltDecks().filter((deck) => deck.source === "ltp.starter-decks");
}

export type BeginChoice = {
  sagas: boolean;
  /** The step to begin at; the first step when null. */
  start: string | null;
  /** The deck to copy into the progression's list; null for Build my own. */
  deck: PrebuiltDeck | null;
};

export type Begun = {
  progression: Progression;
  /** The copy of the chosen deck, in the progression's list; null for Build my own. */
  deckId: string | null;
  /** The quest the briefing opens on: the first of the step the progression begins at. */
  scenarioId: string;
};

/**
 * Makes the progression, its deck list and the copy of the chosen deck. The progression gets its first name ("Progression", then "Progression 2").
 * The first quest is found before anything is saved, with the fan-made switch as it is now, so a start the path cannot play leaves nothing behind; a failure after that takes back what was made.
 */
export function begin<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, choice: BeginChoice): Begun {
  const path = progressionPaths()[0];
  if (!path) throw new Error("data/progression.json holds no path");
  const id = newId("progression");
  const listId = newId("list");
  const fanMade = fanMadeOn();
  const [planned] = addProgression([], { id, path, sagas: choice.sagas, ...(choice.start === null ? {} : { start: choice.start }), deckList: listId });
  const scenarioId = planned ? progressionProgress(planned, path, [], fanMade).currentQuest : null;
  if (!planned || !scenarioId) throw new Error("the new progression has no quest to play");
  const lists = deckListsStore.getState();
  const progressions = progressionStore.getState();
  lists.add(listId, nextProgressionName(progressions.progressions), progressionCollectionId(id), false);
  progressions.add({ id, path, sagas: choice.sagas, ...(choice.start === null ? {} : { start: choice.start }), deckList: listId });
  try {
    const progression = progressionStore.getState().progressions.find((item) => item.id === id);
    if (!progression) throw new Error("the progression was not added");
    const deckId = choice.deck ? writeDeck(user, { id: null, name: choice.deck.name, heroes: choice.deck.heroes, cards: choice.deck.cards, side: choice.deck.sideboard }) : null;
    if (deckId) deckListsStore.getState().move(deckId, listId);
    return { progression, deckId, scenarioId };
  } catch (error) {
    progressionStore.getState().remove(id);
    deckListsStore.getState().remove(listId);
    throw error;
  }
}

/** `begin`, or null when it cannot (the screen says so and stays open, ready for another try). */
export function tryBegin<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, choice: BeginChoice): Begun | null {
  try {
    return begin(user, choice);
  } catch {
    return null;
  }
}
