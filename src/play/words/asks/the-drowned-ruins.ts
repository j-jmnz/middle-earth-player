import type { Ask } from "../asks.ts";

// The choice words of the picks the engine asks in the-drowned-ruins: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-drowned-ruins --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-drowned-ruins` prints each sentence.
// The first player answers for the group at a tie, so those sentences are not owned (the sheet adds who chooses).
export const ASKS: Readonly<Record<string, Ask>> = {
  "11200:campaignSetup:1 @6 TradeDamageForThreat": { owned: true, note: "Campaign Setup: you may deal 1 damage to a character you control to lower your threat by 1. Each character in play is offered in turn.", verb: "Trade" },
  "11203:action:1 @0.spyglass.0.spyglassOutside.0 TakeCardFromCollection": { owned: true, note: "{card}: take Spyglass from outside the game and put it into play, attached to a hero in play.", verb: "Take" },

  // The Drowned Ruins Nightmare (9052). The first player answers for the group.
  "905204:forced:1 @1 flip": { label: "Flip Jagged Cavern to its Grotto side" },
  "905204:forced:1 @1 stay": { label: "Keep Jagged Cavern on its Underwater side" },
  "905205:forced:2 @0.0 SearchMove": { owned: true, note: "Submerged Crawlway: choose an enemy from the encounter deck or discard pile to add to the staging area. The deck is then shuffled.", verb: "Add" },
  "905205:forced:2 @2 flip": { label: "Flip Submerged Crawlway to its Grotto side" },
  "905205:forced:2 @2 stay": { label: "Keep Submerged Crawlway on its Underwater side" },
  "905206:whenRevealed:1 @0 SearchMove": { note: "Submerged Dead: each other Submerged Dead in the encounter discard pile is added to the staging area.", verb: "Add" },
  "905209:forced:1 @0 Pick": { note: "Flooded Caverns: choose an Underwater location in the victory display to put on the bottom of the Grotto deck, Grotto side up. Flooded Caverns then returns to the staging area.", verb: "Return" },
  "905210:whenRevealed:1 @2 Pick": { note: "Pit Into the Depths: the active Grotto location loses all its progress and flips to its Underwater side.", verb: "Flip" },
  "905211:whenRevealed:1 @1 ChooseX": {
    note: "Sulfur Cloud: choose X, from 0 to 10. Each player raises threat by X. Underwater locations take at most X x 2 progress this phase.",
    xRows: { label: "Raise each player's threat by {x}: at most {x} x 2 progress on Underwater locations" },
  },
};
