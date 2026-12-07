import type { Ask } from "../asks.ts";

// The choice words of The Horse Lord's Ire (oaths-of-the-rohirrim part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-horse-lords-ire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-horse-lords-ire` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
