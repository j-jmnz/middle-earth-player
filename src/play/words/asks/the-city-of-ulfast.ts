import type { Ask } from "../asks.ts";

// The choice words of The City of Ulfast (vengeance-of-mordor part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-city-of-ulfast --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-city-of-ulfast` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
