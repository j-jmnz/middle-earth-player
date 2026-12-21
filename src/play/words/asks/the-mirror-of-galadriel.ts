import type { Ask } from "../asks.ts";

// The choice words of The Mirror of Galadriel (alep-standalone-scenarios part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-mirror-of-galadriel --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-mirror-of-galadriel` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
