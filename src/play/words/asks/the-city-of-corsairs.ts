import type { Ask } from "../asks.ts";

// The choice words of the picks the engine asks in the-city-of-corsairs: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-city-of-corsairs --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-city-of-corsairs` prints each sentence.
// The first player answers for the group at a tie, so those sentences are not owned (the sheet adds who chooses).
export const ASKS: Readonly<Record<string, Ask>> = {
  "11214:whenRevealed:1 @1 TakeCardFromCollection": { note: "{card}: take Gandalf (Core Set) from the players' collections and put him into play under any player's control, ignoring uniqueness.", verb: "Take" },

  // The City of Corsairs Nightmare (9054).
  "905402:forced:2 @0 stage": { label: "Add Patrol Ship to the staging area" },
  "905402:forced:2 @0 cancel": { label: "Cancel every Wheel symbol found in this Sailing test" },
  "905403:shadow:1 @0 resources": { label: "Add 2 resources to the attacking Raider" },
  "905403:shadow:1 @0 attack": { label: "The attacking Raider makes an additional attack after this one" },
  "905406:whenRevealed:1 @0 Pick": { note: "Inspiring Fury: the first player chooses an enemy with the highest Attack. It is dealt Inspiring Fury as a shadow card.", verb: "Deal" },
  "905408:forced:1 @0 Pick": { note: "Umbar Patrol: the first player chooses among the Raider enemies tied for the most resources. It gets 2 resources.", verb: "Give" },
  "905410:whenRevealed:1 @0.0 Pick": { owned: true, note: "Slave Trade: choose an ally you control to take 2 damage.", verb: "Damage" },
  "905410:whenRevealed:1 @0.2 Pick": { note: "Slave Trade: the first player chooses a Raider enemy in play. It gets resources equal to the destroyed ally's cost.", verb: "Give" },
  "905410:shadow:1 @0 Pick": { owned: true, note: "Slave Trade: choose an attachment you control to discard.", verb: "Discard" },
};
