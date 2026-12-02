import type { Ask } from "../asks.ts";

// The choice words of Breaking of the Fellowship, one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario breaking-of-the-fellowship --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=breaking-of-the-fellowship` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 906605:travel:1 (Western Emyn Muil, travel): Travel: A player at this stage must engage the highest toughness enemy in the staging area to travel here.
  "906605:travel:1 @0 Pick": { owned: true, note: "{card}: choose an enemy tied for the highest Toughness in the staging area to engage, in order to travel here.", verb: "Engage" },
};
