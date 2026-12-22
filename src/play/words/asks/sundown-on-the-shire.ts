import type { Ask } from "../asks.ts";

// The choice words of Sundown on the Shire (fell-summer part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario sundown-on-the-shire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=sundown-on-the-shire` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {};
