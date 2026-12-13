import type { Ask } from "../asks.ts";

// The choice words of The Scouring of the Shire (alep-standalone-scenarios part 1), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-scouring-of-the-shire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-scouring-of-the-shire` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 500017:action:1 (Awake! Fire, Foes! Awake!, action): Encounter Action: Engage a Ruffian enemy in the encounter discard pile. Any player may trigger this effect.
  "500017:action:1 @0 Pick": { owned: true, note: "{card}: choose a Ruffian enemy in the encounter discard pile to engage you. Any player may use this action.", verb: "Engage" },
  // 500030:forced:1 (Hobbiton Road, forced): Forced: After Hobbiton Road leaves play, put a Ruffian enemy in the discard pile into play engaged with a player.
  "500030:forced:1 @0 Pick": { note: "{card}: the first player chooses the player the Ruffian enemy from the encounter discard pile will be engaged with.", verb: "Choose" },
  "500030:forced:1 @2 Pick": { owned: true, note: "{card}: choose a Ruffian enemy in the encounter discard pile to put into play engaged with you.", verb: "Engage" },
  // 500035:whenRevealed:1 (Take Him, Lads!, whenRevealed): When Revealed: Raise each player's threat by 4. Then, each player discards an ally they control and reduces their threat by X, where X is the printed cost of their discarded ally.
  "500035:whenRevealed:1 @1.0 Pick": { owned: true, note: "Choose an ally you control to discard to {card}. Your threat then drops by its printed cost.", verb: "Discard" },
};
