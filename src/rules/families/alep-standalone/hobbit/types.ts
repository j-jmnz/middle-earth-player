// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-boons-area, alep.faq-the-hobbit-riddles-examples (data/rules/entries.json). What The Hobbit keeps beside the cards; state-types.ts holds it as `hobbit`.
import type { ScenarioState } from "../../../core/state.ts";

/** The five stage piles of the Setup (503001:A:1) in play order: the zone of the pile for stage 2 to 6. */
export const STAGE_PILES = { 2: "stage2Pile", 3: "stage3Pile", 4: "stage4Pile", 5: "stage5Pile", 6: "stage6Pile" } as const;
export type StageNumber = keyof typeof STAGE_PILES;

// The cards exhausted for Riddles in the Dark and not yet readied (`riddled`), the poison tokens (`poison`) and the barrel tokens (`barrels`) on cards by card id, and the phase key (round and phase) in which Merrymaking Elves was last revealed (`merry`).
// Absent in every other game; present once the Setup creates the piles (families/alep-standalone/hobbit/piles.ts).
export type HobbitState = {
  readonly riddled: readonly string[];
  readonly poison: Readonly<Record<string, number>>;
  readonly barrels: Readonly<Record<string, number>>;
  readonly merry?: string;
  // The players Bolg is considered engaged with in the combat phase of this round (503068:A:3), noted at its beginning.
  readonly bolg?: { readonly round: number; readonly seats: readonly number[] };
  // The Longing for Home copies whose owner was asked which tied hero takes them (503023:A:1), until they attach.
  readonly asked?: readonly string[];
  // The cards that entered play in the Planning phase without being played, kept while Two by Two is in play (503022:A:1): the round, the seat and the card.
  readonly puts?: readonly { readonly round: number; readonly seat: number; readonly id: string }[];
  // The clock reading of the last sweep that noted the cards put into play.
  readonly putMark?: number;
  // The Riddles in the Dark attempt in progress: the title of the card just revealed and the letters of the titles of the cards the acting player exhausted so far, accents and case folded away (503041:A:1).
  readonly riddle?: { readonly title: string; readonly letters: string };
};

/** The Hobbit's state of a game: the one it holds, or an empty one before the Setup creates the piles. */
export const hobbitOf = (state: ScenarioState): HobbitState => state.hobbit ?? { riddled: [], poison: {}, barrels: {} };
