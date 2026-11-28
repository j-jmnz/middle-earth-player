import type { Ask } from "../asks.ts";

// The choice words of Challenge of the Wainriders (vengeance-of-mordor part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario challenge-of-the-wainriders --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=challenge-of-the-wainriders` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
