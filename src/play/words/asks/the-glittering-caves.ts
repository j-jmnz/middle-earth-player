import type { Ask } from "../asks.ts";
import { ELIMINATED } from "../asks-conditions.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";

// The choice words of The Glittering Caves (oaths-of-the-rohirrim part 7), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-glittering-caves --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-glittering-caves` prints each sentence.
// The questions the engine asks itself (the Setup swaps, the destination of a move, the split of progress among caves, the cards a cave takes) are worded from the table in src/play/words/scenarios/glittering-caves/ask.ts, as a row cannot name a cave or a seat that is dealt at random.
// A raise of 2 that takes the defending player to the elimination level (50): the last player's elimination loses the game.
const ELIMINATED_BY_THREAT = { when: ELIMINATED(2, ELIMINATION_LEVEL), text: "Tap again: this takes your threat to 50 and eliminates you. If you are the last player, the game is lost" };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 304115:shadow:1 (Wonders of Aglarond): the defending player chooses between Helm's move and 2 threat.
  "304115:shadow:1 @0 Choose": { owned: true, note: "Wonders of Aglarond, shadow: either Helm Hammerhand moves 1 adjacent cave toward the nearest player, or you raise your threat by 2." },
  "304115:shadow:1 @0 helm": { label: "Move Helm 1 cave toward the nearest player", detail: "Helm Hammerhand moves 1 adjacent cave toward the nearest player. Your threat stays as it is" },
  "304115:shadow:1 @0 threat": { label: "Raise your threat by 2", detail: "Helm Hammerhand stays where he is and your threat rises by 2", caution: ELIMINATED_BY_THREAT },
  // 304132:action:2 (Tunnel, Travel Action): every ready character the player controls is exhausted to search the cave, one pick at a time. The Frostbite words of the Gap of Rohan do not apply.
  "304132:action:1 @0 ExhaustCharacters": { owned: true, note: "Tunnel, Travel Action: choose a ready character you control to exhaust. Each ready character you control is exhausted to search this cave.", verb: "Exhaust" },
  // 304137:forced:1 (Locked Door): after the player moves here, 2 characters they control are exhausted.
  "304137:forced:1 @0 ExhaustCharacters": { owned: true, note: "Locked Door, after you moved here: choose a character you control to exhaust. 2 characters you control are exhausted in all.", verb: "Exhaust" },
  // 304138:action:1 (Secret Passage, Travel Action): 6 progress come off this cave first, then the player searches it or moves up to 2 caves away.
  "304138:action:1 @1 Choose": { owned: true, note: "Secret Passage, Travel Action: the 6 progress are off this cave. Either search this cave, or move your token to a cave up to 2 adjacent caves away." },
  "304138:action:1 @1 search": { label: "Search this cave", detail: "Search {card}: its clue is revealed as if from the encounter deck. Your token stays" },
  "304138:action:1 @1 move": { label: "Move up to 2 caves away", detail: "Move your token directly to a cave up to 2 adjacent caves away. The cave is not searched" },
};
