// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-boons-area, alep.faq-the-hobbit-riddles-examples (data/rules/entries.json). What The Hobbit keeps beside the cards; state-types.ts holds it as `hobbit`.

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
  // The Riddles in the Dark attempt in progress: the title of the card just revealed and the letters of the titles of the cards the acting player exhausted so far, accents and case folded away (503041:A:1).
  readonly riddle?: { readonly title: string; readonly letters: string };
};
