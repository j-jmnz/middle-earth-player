// Rules: alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-modular (data/rules/entries.json). What The Mirror of Galadriel keeps beside the cards; state-types.ts holds it as `mirror`.
import type { PileZone } from "../../../core/piles.ts";

/** The three decks that lie beside the encounter deck, in reveal order: the Wave 1 deck, the Wave 2 deck and the Villain deck. */
export type WaveName = "wave1" | "wave2" | "villain";

/** The zone of each deck (core/piles.ts); a card of one that leaves play goes to the encounter discard pile, there is no wave discard pile. */
/** The scenario that plays this family: the Mirror log of its briefing, its table dials and its readouts name it. */
export const MIRROR_SCENARIO = "the-mirror-of-galadriel";

export const WAVE_ZONES = { wave1: "wave1Deck", wave2: "wave2Deck", villain: "villainDeck" } as const satisfies Record<WaveName, PileZone>;

/** The four module objectives, in the order they are chosen. */
export const MODULES = ["scenario", "villain", "wave1", "wave2"] as const;
export type Module = (typeof MODULES)[number];

// `modules`: the id of each chosen objective (Scenario, Villain, Wave 1, Wave 2), kept for the whole game. `current`: the deck Siege of Middle-earth reveals from (505006:A:1), none before the first wave.
// `begun`: Before Player Setup has pushed its frame (families/alep-standalone/mirror/setup.ts). `revealed`: the card the last wave reveal turned up, for the question that may engage it. `doubled`: the number each hero holds doubled by The One Ring (505044:A:3), by hero id. `log`: the boons each seat has earned (the Mirror log, one code for each copy), whose size is B ("the number of boons you have earned"); the briefing fills it. `logs`: each seat's logs from the briefing, by Villain objective code (the loadout's `mirrorLog`); choosing the Villain sets `log` from the chosen one. `easy`: the app's Easy difficulty (the easy mode of 506068). `retreatCut`: what a Response (Ring-bound Soldiers) takes off the Retreat that waits for it. `topFaceup`: Gandalf shows his Villain side, so each deck's top card lies faceup (mirror/deck-top.ts). `topSkip`: the top card whose forced play could not enter play, so the sweep leaves it.
export type MirrorState = { readonly modules: Readonly<Partial<Record<Module, string>>>; readonly current?: WaveName; readonly begun?: true; readonly resolved?: true; readonly revealed?: string; readonly doubled?: Readonly<Record<string, number>>; readonly log?: readonly (readonly string[])[]; readonly logs?: readonly Readonly<Record<string, readonly string[]>>[]; readonly easy?: true; readonly retreatCut?: number; readonly topFaceup?: true; readonly topSkip?: string };

/** The state of a game: the one it holds, or an empty one before Before Player Setup. */
export const mirrorOf = (state: { readonly mirror?: MirrorState }): MirrorState => state.mirror ?? { modules: {} };
