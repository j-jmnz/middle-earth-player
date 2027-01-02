// Begin on the progression setup screen (docs/brief.md, Progression): makes the progression and its deck list, and says which quest the briefing opens on.
// The list names the progression's computed collection, so the deck editor reads the pool of its time (src/screens/collection/collections.ts, collectionOf). The list starts with no deck:
// the first briefing offers the Core Set decks and Build a new deck (src/screens/progression/core-decks.ts).
import { pathFor } from "../../campaign/progression/paths";
import { progressionCollectionId } from "../../campaign/progression/pool";
import { addProgression, nextProgressionName, type CardsOpen, type Progression } from "../../campaign/progression/row";
import { newId } from "../collection/collections";
import { deckListsStore } from "../deck/deck-lists-store";
import { fanMadeOn } from "./computed";
import { progressionProgress } from "./progress";
import { progressionStore } from "../data/progression-store";

export type BeginChoice = {
  sagas: boolean;
  /** Whether The Dark of Mirkwood comes right after the Core Set, not at its release. */
  mirkwoodFirst: boolean;
  /** Whether the releases of the Nightmare decks are optional steps of the path. */
  nightmare: boolean;
  /** Whether a cycle opens its player cards pack by pack or whole. */
  cards: CardsOpen;
  /** The step to begin at; the first step when null. */
  start: string | null;
};

export type Begun = {
  progression: Progression;
  /** The quest the briefing opens on: the first of the step the progression begins at. */
  scenarioId: string;
  /** Whether that step is a Nightmare step, whose briefing deals Nightmare. */
  nightmare: boolean;
};

/**
 * Makes the progression and its deck list. The progression gets its first name ("Progression", then "Progression 2").
 * The first quest is found before anything is saved, with the fan-made switch as it is now, so a start the path cannot play leaves nothing behind.
 */
export function begin(choice: BeginChoice): Begun {
  const path = pathFor({ mirkwoodFirst: choice.mirkwoodFirst, nightmare: choice.nightmare });
  const id = newId("progression");
  const listId = newId("list");
  const row = { id, path, sagas: choice.sagas, cards: choice.cards, ...(choice.start === null ? {} : { start: choice.start }), deckList: listId };
  const [planned] = addProgression([], row);
  const first = planned ? progressionProgress(planned, path, [], fanMadeOn()) : null;
  const scenarioId = first?.currentQuest ?? null;
  if (!planned || !first || !scenarioId) throw new Error("the new progression has no quest to play");
  const progressions = progressionStore.getState();
  deckListsStore.getState().add(listId, nextProgressionName(progressions.progressions), progressionCollectionId(id), false);
  progressions.add(row);
  const progression = progressionStore.getState().progressions.find((item) => item.id === id);
  if (!progression) {
    deckListsStore.getState().remove(listId);
    throw new Error("the progression was not added");
  }
  return { progression, scenarioId, nightmare: first.currentNightmare };
}

/** `begin`, or null when it cannot (the screen says so and stays open, ready for another try). */
export function tryBegin(choice: BeginChoice): Begun | null {
  try {
    return begin(choice);
  } catch {
    return null;
  }
}
