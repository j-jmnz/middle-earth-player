import type { Ask } from "../asks.ts";

// The choice words of the picks the engine asks in temple-of-the-deceived: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario temple-of-the-deceived --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=temple-of-the-deceived` prints each sentence.
// The first player answers for the group at a tie, so those sentences are not owned (the sheet adds who chooses).
export const ASKS: Readonly<Record<string, Ask>> = {
  "12076:forced:1 @0 PickHighestThreat": { note: "{card}: players are tied for the highest threat. Choose the player it engages. It is then dealt 2 shadow cards.", verb: "Engage" },
  "11197:campaignSetup:1 @10 TradeDamageForThreat": { owned: true, note: "Campaign Setup: you may deal 1 damage to a character you control to lower your threat by 1. Each character in play is offered in turn.", verb: "Trade" },
  // 905107:whenRevealed:1 (Deceitful Island, whenRevealed): When Revealed: Switch the placement of the active location with the location above or below it, or to its left (the active location does not change). Then, flip each adjacent location to its "Lost Island" or "Edge of the Temple" side.
  "905107:whenRevealed:1 @0 SwitchActiveLocation": { note: "Deceitful Island: choose the location above, below or to the left of the active location to switch places with. The active location marker stays on the same card.", verb: "Switch" },
  // 905109:whenRevealed:1 (Sudden Precipice, whenRevealed): When Revealed: Attach to the active location. (Counts as a Condition attachment with the text: "Forced: After you travel from attached location to the right, deal 2 damage to each exhausted character.")
  "905109:whenRevealed:1 @0 AttachToActiveLocation": { note: "Sudden Precipice: it attaches to the active location as a Condition. After you travel from that location to the right, deal 2 damage to each exhausted character.", verb: "Attach" },
};
