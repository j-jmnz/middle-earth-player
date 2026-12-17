// Rules: alep.multiple-stages, alep.west-and-east, alep.abandoning-a-main-quest (data/rules/entries.json). The stages of The Siege of Erebor, types only; state-types.ts holds it as `siege`.

/** One stage of the line: its main quest card, the encounter cards in its staging area, its active location and its stage number (2 Eastern Defenses to 5 Erebor, which never changes when another stage leaves). `quest` is null once the card left the stage; `gone`: the stage left play (abandoned). */
export type SiegeStage = {
  num: number;
  quest: string | null;
  staging: readonly string[];
  active: string | null;
  gone?: true;
};

// The stages in a line from the westmost (index 0, Erebor) to the eastmost; the order never changes, an abandoned stage stays in the list with `gone`. `at`: the stage index of each seat (the area a player is at is the stage's: families/alep-standalone/siege/areas.ts).
// `easy`: the game plays on Easy (Eastern Assault's Easy side). `chosen`: the round the players last chose their stages in. `abandoned`: the main quest cards abandoned, in order, whose Forced effect is still to resolve once the abandon is done.
export type SiegeState = {
  stages: readonly SiegeStage[];
  at: readonly [number, number];
  easy: boolean;
  chosen: number;
  abandoned?: readonly string[];
  // The stage index each card was at when it left a staging area or an engagement (a destroyed or discarded card is "at the stage it was at": 502010:A:3).
  last?: Readonly<Record<string, number>>;
};
