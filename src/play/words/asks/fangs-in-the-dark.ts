import type { Ask } from "../asks.ts";

// The choice words of Fangs in the Dark (fell-summer part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario fangs-in-the-dark --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=fangs-in-the-dark` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  "309070:whenRevealed:1 @1 Pick": { owned: true, note: "{card}: as first player, choose one of your heroes to attach it to.", verb: "Attach" },
  "309073:forced:2 @0 Pick": { owned: true, note: "{card}: remove 1 time counter from Follow the Trail.", verb: "Remove" },
};
