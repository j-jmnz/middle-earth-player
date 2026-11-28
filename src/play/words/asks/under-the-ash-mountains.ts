import type { PickSpec } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";

// The choice words of Under the Ash Mountains (vengeance-of-mordor part 7), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario under-the-ash-mountains --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=under-the-ash-mountains` prints each sentence.
// Every shadow and every Choose of an enemy is the defending or engaged player's own, so it is owned. A deck discard that leaves the deck empty arms a caution: at the end of the round a player with no card left in his deck is eliminated (22106:B:2, 22107:B:2).
// The shared Vengeance of Mordor cards of this scenario's encounter sets, if any, would be spread from src/play/words/mordor-asks.ts (`vengeanceOfMordorAsks`): none of its records asks here.
const DECK: PickSpec = { type: "card", control: "you", from: "deck" };
const EMPTIES = (count: number) => ({ when: { kind: "count", pick: DECK, max: count } as const, text: "Tap again: your deck would be empty and you would be eliminated at the end of the round. If you are the last player, the game is lost" });

export const ASKS: Readonly<Record<string, Ask>> = {
  // 22095:A:2 (Shadow): the attacking enemy gets +X Attack, X the cost of the top card of the defending player's discard pile.
  "22095:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Nameless Beast's shadow: choose the top card of your discard pile. The attacking enemy gets +Attack equal to its cost until the end of the attack.", verb: "Boost" },

  // 22098:A:2 (Forced after it engages you): discard the top card of your deck, or it gets +2 Attack until the end of the round.
  "22098:forced:1 @0 Choose": { owned: true, why: "it engaged you.", note: "Spawn of Shelob: discard the top card of your deck, or it gets +2 Attack until the end of the round." },
  "22098:forced:1 @0 discard": { label: "Discard the top card of your deck", caution: EMPTIES(1) },
  "22098:forced:1 @0 attack": { label: "{card} gets +2 Attack until the end of the round" },
  // 22098:A:3 (Shadow): the defending player exhausts a character he controls.
  "22098:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Spawn of Shelob's shadow: choose a character you control to exhaust.", verb: "Exhaust" },

  // 22103:A:2 (Shadow): discard an attachment you control; if the attack destroys a character, discard another.
  "22103:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Ransacked Supplies' shadow: choose an attachment you control to discard.", verb: "Discard" },
  "22103:shadow:1 @2.0 Pick": { owned: true, why: "the attack destroyed a character.", note: "Ransacked Supplies' shadow: choose another attachment you control to discard.", verb: "Discard" },

  // 22104:A:3 (Shadow): the defending player discards the top 2 cards of his deck, or the attacking enemy returns to the staging area after the attack.
  "22104:shadow:1 @0 Choose": { owned: true, why: "shadow effect.", note: "Burning Reek's shadow: discard the top 2 cards of your deck, or return the attacking enemy to the staging area after this attack." },
  "22104:shadow:1 @0 discard": { label: "Discard the top 2 cards of your deck", caution: EMPTIES(2) },
  "22104:shadow:1 @0 staging": { label: "Return the attacking enemy to the staging area after this attack" },

  // 22105:A:1 (When Revealed): each player assigns X damage among the characters he controls; each damaged character is exhausted.
  "22105:whenRevealed:1 @0 AssignDamage": { owned: true, why: "it was revealed.", note: "Writhing Shadows: assign {x} damage among the characters you control ({left} left). Each damaged character is exhausted.", bind: { x: { questCards: true, plus: 1 } }, verb: "Assign" },

  // 22106:A:1 (Setup): each other player adds a different location from the encounter deck to the staging area.
  "22106:setup:1 @1.0 SearchMove": { owned: true, note: "Passage into Mordor: choose a location from the encounter deck, different from the other players' locations, to add to the staging area.", verb: "Add", rowStats: ["threat", "questPoints"] },

  // 22107:A:1 (When Revealed): the first player searches the encounter deck and discard pile for a side quest and reveals it.
  "22107:whenRevealed:1 @0 PickSideQuestInEncounter": { owned: true, why: "it was revealed.", note: "An Evil Place: choose 1 encounter side quest from the encounter deck or discard pile to reveal.", verb: "Reveal" },
};
