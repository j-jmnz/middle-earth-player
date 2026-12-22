import type { Ask } from "../asks.ts";

// The choice words of The Brandywine Pursuit (fell-summer part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-brandywine-pursuit --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-brandywine-pursuit` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  "310088:response:1 @0.0.raft.0 Pick": { owned: true, note: "{card}: choose your Raft. It gains 2 tokens.", verb: "Choose" },
  "310097:shadow:1 @0 Pick": { note: "{card}: choose the attacking enemy.", verb: "Choose" },
  "310107:response:1 @0.0 Pick": { owned: true, note: "{card}: choose your Raft. It gains 2 tokens.", verb: "Choose" },
  "310109:whenRevealed:1 @0.0 Pick": { note: "{card}: choose a Raft. It gains 1 token.", verb: "Choose" },
};
