// The shape of one seat of a game: its cards by zone, its threat and the areas it holds apart once the stages separate. Re-exported by state-types.ts and state.ts.

export type Seat = {
  threat: number;
  deck: readonly string[];
  hand: readonly string[];
  discard: readonly string[];
  heroes: readonly string[];
  play: readonly string[];
  engaged: readonly string[];
  // This seat's own staging area, once stage 2B has created the separate areas (`ScenarioState.separate`): the ids of its encounter cards, a
  // subset of `ScenarioState.staging`, which keeps every staging card in any area (families/breaking/areas.ts).
  staging: readonly string[];
  // The seat's own quest stage while stages are separate (the stage 3 and 4 cards, zone questStage); `ScenarioState.questStage` is then null, unless a stage no player is at is parked in it (Fog on the Barrow-downs, `parkedStage`).
  // Absent in every other game (families/breaking/areas.ts).
  stage?: string;
  // The seat's own active location while stages are separate (the card, zone activeLocation); `ScenarioState.activeLocation` and `secondActiveLocation` then mirror the
  // seats' (seat 0's and seat 1's) for code that reads them outside a seat's view (families/breaking/areas.ts). Absent in every other game.
  active?: string;
  // This seat's captured deck, top card first (the cards in the zone `captured` with no host that this seat owns; mec108.captured-deck, families/captured/). Absent in a game with none.
  captured?: readonly string[];
  // The seat whose staging area and stage this seat shares after it joined that player (mec108.joining-another-player, families/captured/join.ts): its own staging, stage and active location are empty then. Absent while it has an area of its own.
  joined?: number;
  // The hero this seat chose to start with in Escape from Mount Gram (families/captured/deck.ts): the table's round-1 note reads its threat cost, and a hero rescued later is not it.
  startHero?: string;
  eliminated: boolean;
  // Encounter cards attached to the top of this seat's deck, oldest first (Iron Shackles, 01105:A:1; families/dungeon.ts). Absent when none.
  deckAttached?: readonly string[];
};
