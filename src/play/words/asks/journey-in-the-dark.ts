import type { Ask } from "../asks.ts";

// The choice words of the Journey in the Dark Nightmare deck (deck 9065), one entry for each Pick and Choose of its records that the families' sentence does not name the result of: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// The scenario's own cards keep the families' words. `pnpm test scenario journey-in-the-dark --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=journey-in-the-dark` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 906509 Cut Off (When Revealed): the revealing player either deals 1 damage to each character he controls, or no progress can be placed on the quest until the end of the round (the second when he controls no character).
  "906509:whenRevealed:1 @0 Choose": { owned: true, note: "{card}: deal 1 damage to each character you control, or stop all quest progress this round." },
  "906509:whenRevealed:1 @0 damage": { label: "Deal 1 damage to each character you control" },
  "906509:whenRevealed:1 @0 progress": { label: "No progress can be placed on the quest until the end of the round" },
};
