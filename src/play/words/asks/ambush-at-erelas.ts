import type { Ask } from "../asks.ts";

// The choice words of Ambush at Erelas (oaths-of-the-rohirrim part 1), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario ambush-at-erelas --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=ambush-at-erelas` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 300027:whenRevealed:1 (Cold from the Mountains, whenRevealed): When Revealed: Each player that controls more than 2 allies must discard an ally they control (discard 2 instead if they control more than 5).
  "300027:whenRevealed:1 @0.0 Pick": { owned: true, note: "Cold from the Mountains: you control more than 2 allies. Choose an ally you control to discard.", verb: "Discard" },
  "300027:whenRevealed:1 @0.2 Pick": { owned: true, note: "Cold from the Mountains: you control more than 5 allies, so you discard a second ally. Choose an ally you control to discard.", verb: "Discard" },
  // 300027:shadow:1 (Cold from the Mountains, shadow): Shadow: Exhaust a character you control.
  "300027:shadow:1 @0 Pick": { owned: true, note: "Shadow of Cold from the Mountains: choose a character you control to exhaust.", verb: "Exhaust" },
  // 300029:whenRevealed:1 (Tired and Hungry, whenRevealed): When Revealed: Attach to a ready hero without a copy of Tired and Hungry. Otherwise, Tired and Hungry gains surge.
  "300029:whenRevealed:1 @0 Pick": { note: "Tired and Hungry: the first player chooses a ready hero without a copy of it. Tired and Hungry attaches to that hero.", verb: "Attach" },
  // 300048:forced:1 (Plundered Goods, forced): Forced: When an enemy leaves play, add 1 card from its loot pile to Plundered Goods' loot pile, then add another card from its loot pile to its owner's hand. Discard the rest.
  "300048:forced:1 @0 Pick": { note: "An enemy left play: the first player chooses 1 card from its loot pile to add to Plundered Goods' loot pile.", verb: "Add" },
  "300048:forced:1 @2 Pick": { note: "An enemy left play: the first player chooses another card from its loot pile to add to its owner's hand. The rest of the pile is discarded.", verb: "To hand" },
  // 300050:forced:3 (Grasping Slaver, forced): Forced: After Grasping Slaver attacks, deal X damage among characters you control. X is the number of ally cards in Grasping Slaver's loot pile.
  "300050:forced:3 @0 AssignDamage": { owned: true, note: "Grasping Slaver attacked: assign {left} damage among characters you control, one for each ally card in its loot pile.", title: "{card}: assign {left}", verb: "Assign" },
  // 300053:travel:1 (Erelas Gates, travel): Travel: Each player must choose an enemy and add the top card of their deck to that enemy's loot pile.
  "300053:travel:1 @0.0 Pick": { owned: true, note: "Erelas Gates: choose an enemy in play. The top card of your deck is added to that enemy's loot pile.", verb: "Add" },
  // 300055:travel:1 (Erelas Stables, travel): Travel: Return an enemy engaged with a player to the staging area.
  "300055:travel:1 @0 Pick": { note: "Erelas Stables: the first player chooses an enemy engaged with a player to return to the staging area.", verb: "Return" },
  // 300056:whenRevealed:1 (Chaos in the Hills, whenRevealed): When Revealed: Return the engaged enemy with the highest engagement cost to the staging area. If no enemy was returned to the staging area this way, Chaos in the Hills gains surge.
  "300056:whenRevealed:1 @0 Pick": { note: "Chaos in the Hills: the first player chooses among the engaged enemies tied for the highest engagement cost. It returns to the staging area.", verb: "Return" },
  // 300057:whenRevealed:1 (Looted Weapons, whenRevealed): When Revealed: Attach to the enemy in play with the highest engagement cost. Then, each player adds an Item attachment they control to that enemy's loot pile, if able. If there are no enemies in play, Looted Weapons gains surge.
  "300057:whenRevealed:1 @0 Pick": { note: "Looted Weapons: the first player chooses among the enemies in play tied for the highest engagement cost. Looted Weapons attaches to it.", verb: "Attach" },
  "300057:whenRevealed:1 @2.0 Pick": { owned: true, note: "Looted Weapons: choose an Item attachment you control to add to that enemy's loot pile.", verb: "Add" },
  // 300086:setup:1 (Drive Them Away, setup): Setup: Set Brigand Ringleader aside, out of play. Add Plundered Goods to the staging area. Each player searches the encounter deck for a different enemy and adds it to the staging area. Shuffle the encounter deck.
  "300086:setup:1 @0.0 SearchMove": { owned: true, note: "Drive Them Away: choose an enemy from the encounter deck that no other player chose. It is added to the staging area, then the deck is shuffled.", verb: "Add" },
  // 300086:action:1 (Drive Them Away, action): Encounter Action: Remove 5 progress from this stage to choose a card in a loot pile and discard it. (Limit once per round per player.)
  "300086:action:1 @1 Pick": { note: "Drive Them Away: 5 progress removed. Choose a card in any enemy's loot pile to discard to its owner's discard pile.", verb: "Discard" },
  // 300087:whenRevealed:1 (Ambush!, whenRevealed): When Revealed: End the current phase. Add Brigand Ringleader to the staging area. Each player not engaged with an enemy searches the encounter deck and discard pile for an enemy to put into play and engages it. Shuffle the encounter deck.
  "300087:whenRevealed:1 @2.0 SearchMove": { owned: true, note: "Ambush!: you are not engaged with an enemy. Choose an enemy from the encounter deck or discard pile to put into play engaged with you.", verb: "Engage" },
  // 300087:action:1 (Ambush!, action): Planning Action: Remove 5 progress from this stage to choose a card in a loot pile. The owner of that card may either discard it or play it for no cost. Limit four times per round for the group.
  "300087:action:1 @1 Pick": { note: "Ambush!: 5 progress removed. Choose a card in any enemy's loot pile. Its owner discards it or plays it for no cost.", verb: "Choose" },
};
