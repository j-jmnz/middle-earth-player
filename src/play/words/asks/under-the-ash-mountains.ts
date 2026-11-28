import type { Ask } from "../asks.ts";

// The choice words of Under the Ash Mountains (vengeance-of-mordor part 7), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario under-the-ash-mountains --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=under-the-ash-mountains` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
