import type { Amount, PickSpec } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";
import type { When } from "../asks-conditions.ts";
import { vengeanceOfMordorAsks } from "../mordor-asks.ts";

// The choice words of The Temple of Doom (vengeance-of-mordor part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-temple-of-doom --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-temple-of-doom` prints each sentence.
// The first player answers for the group at each "highest or lowest" tie and at Place of Evil's Choose, so those sentences are not owned; a choice of one player's own (the character that takes X damage, the hero The Legacy of Mordor hurts, the card the Lord of Middle-earth discards, the cards Under the Watchful Eye discards) is owned and names its card in `why`.
// No row here raises a player's threat. Place of Evil's damage row arms a caution when Tribute's damage then reaches 4 at the end of the round with no card left in the Power of Mordor deck: the players lose.
// The damage tokens on Tribute to Mordor (it reveals a card of the Power of Mordor deck at 4).
const TRIBUTE_DAMAGE: Amount = { stat: "damage", ofNamed: "Tribute to Mordor" };
// Place of Evil's damage row: Tribute's damage plus that 1 plus the 1 of the end of the round is 4 or more (3 is less than that sum), and the Power of Mordor deck has no card left.
const REVEALS_AT_END: When = { kind: "less", left: 3, right: { stat: "damage", ofNamed: "Tribute to Mordor", plus: 2 } };
const DECK_EMPTY: When = { kind: "less", left: { pile: "powerOfMordor" }, right: 1 };
const LOSES_AT_END: When = { kind: "all", conditions: [REVEALS_AT_END, DECK_EMPTY] } as When;
// "The Easterling enemy without a copy of the attachment that is tied for the lowest Attack / highest engagement cost / highest Attack", the cards the first player chooses among.
const EASTERLING = { type: "enemy", control: "any", staging: true, trait: "Easterling" } as const;
const LOWEST_ATTACK = (title: string): PickSpec => ({ ...EASTERLING, hasAttachment: { names: [title], none: true }, lowestAttack: true });
const HIGHEST_COST = (title: string): PickSpec => ({ ...EASTERLING, hasAttachment: { names: [title], none: true }, highestEngagementCost: true });
const HIGHEST_ATTACK: PickSpec = { ...EASTERLING, highestAttack: true };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 21059, 21060 and 21068 are worded in src/play/words/mordor-asks.ts: The Fortress of Nurn deals them too.
  ...vengeanceOfMordorAsks("21059", "21060", "21068"),

  // 21022:A:3 (When Revealed): attach to the Easterling enemy with the lowest Attack that has no Sword of Rhûn.
  "21022:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} Easterling enemies are tied for the lowest Attack ({lowAttack}) and have no Sword of Rhûn. Choose the one it attaches to.",
    bind: { tied: { count: LOWEST_ATTACK("Sword of Rhûn") } },
    named: { low: { pick: LOWEST_ATTACK("Sword of Rhûn"), otherwise: "the same" } },
    verb: "Attach",
  },
  // 21023:A:3 (When Revealed): attach to the Easterling enemy with the highest engagement cost that has no Recurve Bow.
  "21023:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} Easterling enemies are tied for the highest engagement cost ({highCost}) and have no Recurve Bow. Choose the one it attaches to.",
    bind: { tied: { count: HIGHEST_COST("Recurve Bow") } },
    named: { high: { pick: HIGHEST_COST("Recurve Bow"), otherwise: "the same" } },
    verb: "Attach",
  },
  // 21024:A:2 (Forced after it becomes the current quest): the highest Attack Easterling enemy in the staging area attacks the first player.
  "21024:forced:2 @0 Pick": {
    note: "{card}: {tied} Easterling enemies in the staging area are tied for the highest Attack ({topAttack}). Choose the one that attacks {owner} now.",
    bind: { tied: { count: HIGHEST_ATTACK } },
    named: { top: { pick: HIGHEST_ATTACK, otherwise: "the same" } },
    verb: "Attack",
  },

  // 21056:A:1 (Forced when it leaves play): each player chooses a character they control to take X damage, X one more than the quest stages in the victory display.
  "21056:forced:1 @0.0 Pick": {
    owned: true,
    why: "it left play.",
    note: "Deal {x} damage to a character you control.",
    bind: { x: { count: { type: "card", control: "any", from: "victory", cardType: "quest" }, plus: 1 } },
    verb: "Damage",
  },

  // 21057:A:1 (When Revealed): 1 damage goes on Tribute to Mordor, then the first player chooses: 1 more damage on it, or Place of Evil gains surge.
  "21057:whenRevealed:1 @1 Choose": { note: "{card}: {owner} chooses for all the players. Tribute to Mordor holds {tribute} of 4 damage (it reveals a Power of Mordor card at 4). Place 1 more, or {card} gains surge.", bind: { tribute: TRIBUTE_DAMAGE } },
  "21057:whenRevealed:1 @1 damage": {
    label: [
      { when: LOSES_AT_END, text: "Place 1 more damage on Tribute ({tribute} to {next} of 4): the players lose at the end of the round" },
      { when: REVEALS_AT_END, text: "Place 1 more damage on Tribute ({tribute} to {next} of 4): a Power of Mordor card is revealed at the end of the round" },
      { text: "Place 1 more damage on Tribute ({tribute} to {next} of 4)" },
    ],
    bind: { tribute: TRIBUTE_DAMAGE, next: { stat: "damage", ofNamed: "Tribute to Mordor", plus: 1 } },
    caution: { when: LOSES_AT_END, text: "Tap again: the Power of Mordor deck is empty and the players lose at the end of the round" },
  },
  "21057:whenRevealed:1 @1 surge": { label: "{card} gains surge (reveal 1 more encounter card)" },


  // 21081:B:1 (Forced at the beginning of the quest phase): each player deals 1 damage to a hero they control and exhausts it; it cannot ready or be healed until the refresh phase.
  "21081:forced:1 @0.0 Pick": { owned: true, why: "the quest phase begins.", note: "Choose a hero you control. It takes 1 damage and exhausts, and cannot ready or be healed until the refresh phase.", verb: "Hurt" },

  // 21085:B:2 (Forced at the beginning of the quest phase): each player discards 1 card from hand; no more than X progress goes on this stage this round, X the total cost of the discarded cards.
  "21085:forced:1 @0.0 Pick": { owned: true, why: "the quest phase begins.", note: "Choose a card in your hand to discard. Its printed cost adds to X, the most progress this stage can take this round. X is {x} so far.", bind: { x: { x: true } }, verb: "Discard" },
};
