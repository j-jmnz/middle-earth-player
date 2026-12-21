// The Setup steps of A Long-extended Party's standalone scenarios (docs/scenarios/alep-standalone-scenarios.md, Data); the reader is normalize/fan-made/setup-alep-standalone-scenarios.ts. They are part of `SetupStep` (setup-text.ts).
export type AlepStandaloneStep =
  | "createBoonsArea" // The Hobbit, "Create the boons area (see rules)" (alep.the-hobbit-boons-area)
  | "createStagePiles" // The Hobbit, "Create 5 piles of faceup encounter cards: Stage 2 ... Stage 6 by separating the encounter cards by their Stage X trait": `codes` the cards of those stages, `count` the piles
  | "remindContract" // The Hobbit, "Remind the players that Thorin's Company is a valid contract to select for this scenario"
  | "chooseModuleObjectives" // The Mirror of Galadriel, "From The Mirror of Galadriel encounter set, choose a Scenario and a Villain objective. Then choose a Wave 1 and a Wave 2 objective ...": `codes` the module objectives of the set (alep.the-mirror-of-galadriel-modular)
  | "removeUnchosenObjectives" // The Mirror of Galadriel, "Remove any unchosen objectives from the game"
  | "resolveChosenObjectives" // The Mirror of Galadriel, "Resolve the Setup effects on the 4 chosen objectives": `count` the objectives
  | "holdQuestFaceup" // The Mirror of Galadriel, "Do not flip this card over until the end of Setup"
  | "readPlayerCard"; // The Hobbit, "Read the Master Burglar player card": `codes` the card
