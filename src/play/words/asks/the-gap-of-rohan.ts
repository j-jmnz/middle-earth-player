import type { Ask } from "../asks.ts";

// The choice words of The Gap of Rohan (oaths-of-the-rohirrim part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-gap-of-rohan --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-gap-of-rohan` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 300029:whenRevealed:1 (Tired and Hungry, dealt here as in Ambush at Erelas): the same entry. The Build task adds the entries of this scenario's own records; the Words task words them.
  "300029:whenRevealed:1 @0 Pick": { note: "Tired and Hungry: the first player chooses a ready hero without a copy of it. Tired and Hungry attaches to that hero.", verb: "Attach" },
};
