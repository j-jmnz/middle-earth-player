import type { Condition } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";
import { DETERMINATION_ASKS, LOOT_BOON_ASKS, POOL_BOON_ASKS } from "../pool-boon-asks.ts";

// The choice words of The Battle of Carn Dûm (angmar-awakened part 8), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-battle-of-carn-dum --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-battle-of-carn-dum` prints each sentence.
// Solo play: Lore of Ancient Arnor returns 2 cards when its controller is the only player (10190:A:1).
const ONLY_PLAYER: Condition = { kind: "less", left: { players: true }, right: 2 };
const LORE_REST = "The rest of your discard pile is shuffled into your deck, and Lore of Ancient Arnor is removed from the game.";

export const ASKS: Readonly<Record<string, Ask>> = {
  // 10137:A:1 (When Revealed): each player distributes damage among the questing characters they control equal to the printed cost of the highest cost card in their own discard pile.
  "10137:whenRevealed:1 @0.0 AssignDamage": { owned: true, note: "Vile Affliction: assign {x} damage, the highest printed cost in your discard pile, among the questing characters you control ({left} left).", bind: { x: { discardPileMaxCost: true } }, verb: "Assign" },

  // 10190:A:1 (Action): each player returns 1 card from their own discard pile to their hand, 2 when they are the only player; the rest of that pile is shuffled into their own deck.
  "10190:action:1 @0.0 Pick": {
    owned: true,
    note: [
      { when: ONLY_PLAYER, text: `Lore of Ancient Arnor: you are the only player, so choose the first of 2 cards from your discard pile to return to your hand. ${LORE_REST}` },
      { text: `Lore of Ancient Arnor: choose 1 card from your discard pile to return to your hand. ${LORE_REST}` },
    ],
    verb: "Return",
  },
  "10190:action:1 @0.2 Pick": { owned: true, note: "Lore of Ancient Arnor: as the only player, choose the second of 2 cards from your discard pile to return.", verb: "Return" },

  // Determination (10172:A:1), Ruthless (10164:A:4), Berelind (10176:A:1) and Laermuin (10179:A:1): the pool boons this scenario can deal, worded once for every scenario that can deal them.
  ...DETERMINATION_ASKS,
  ...POOL_BOON_ASKS,
  ...LOOT_BOON_ASKS,

  // Nightmare deck (904401 to 904411). 904403:A:1 (Forced): with 3 shadow cards dealt to it they are all discarded and each player discards an ally he controls. 904403:A:2 (Shadow): raise your threat by 4, or discard an ally you control.
  "904403:forced:1 @1.0 Pick": { owned: true, note: "Thaurdir's Elite holds 3 shadow cards. Choose an ally you control to discard.", verb: "Discard" },
  "904403:shadow:1 @0 threat": { label: "Raise your threat by 4" },
  "904403:shadow:1 @0 ally": { label: "Discard an ally you control" },
  "904403:shadow:1 @0.ally.0 Pick": { owned: true, note: "Thaurdir's Elite: choose an ally you control to discard.", verb: "Discard" },

  // 904404:A:2 (Travel): each player deals 2 damage to a character he controls to travel here.
  "904404:travel:1 @0 AssignDamage": { owned: true, note: "Stronghold Tower: to travel here, choose a character you control to take 2 damage.", verb: "Assign" },

  // 904405:A:1 (Forced after it is explored): it is dealt as a shadow card to the enemy in the staging area with the lowest engagement cost; the first player chooses among a tie.
  "904405:forced:1 @0 Pick": { note: "Gates of Carn Dûm: enemies in the staging area tie for the lowest engagement cost. Choose the enemy it is dealt to as a shadow card.", verb: "Deal" },

  // 904407:A:1 (When Revealed): the first player deals 1 shadow card to each enemy in the staging area, or searches the encounter deck and discard pile for a side quest and adds it to the staging area.
  "904407:whenRevealed:1 @0 shadows": { label: "Deal 1 shadow card to each enemy in the staging area" },
  "904407:whenRevealed:1 @0 search": { label: "Search the encounter deck and discard pile for a side quest and add it to the staging area" },
  "904407:whenRevealed:1 @0.search.0 SearchMove": { note: "Howling of Wargs: choose a side quest from the encounter deck or discard pile to add to the staging area. The encounter deck is shuffled after.", verb: "Add" },

  // 904409:A:2 (Forced at the end of the combat phase): the first player assigns X damage among characters in play, X the shadow cards dealt to enemies in the staging area.
  "904409:forced:1 @0 AssignDamage": { note: "Protect the Flanks: assign {x} damage among characters in play, one for each shadow card dealt to an enemy in the staging area ({left} left).", bind: { x: { shadowCardsStaged: true } }, verb: "Assign" },
};
