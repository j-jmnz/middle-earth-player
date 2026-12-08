import type { Ask } from "../asks.ts";

// The choice words of Fire on the Eastemnet (oaths-of-the-rohirrim part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario fire-on-the-eastemnet --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=fire-on-the-eastemnet` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 300045:whenRevealed:1 (Crimson Banner, dealt here as in The Horse-lords' Ire): the same entry.
  "300045:whenRevealed:1 @0 Pick": {
    owned: true,
    note: "Crimson Banner: choose the non-unique Orc enemy in play with the highest engagement cost. Crimson Banner attaches to it.",
    verb: "Attach",
  },
};
