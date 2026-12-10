import type { Ask } from "../asks.ts";
import { ELIMINATED, ELIMINATES_OWNER } from "../asks-conditions.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";

// The choice words of The Aldburg Plot (oaths-of-the-rohirrim part 4), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-aldburg-plot --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-aldburg-plot` prints each sentence.
// A Clue objective is attached to a hero of any player, so a pick over heroes names its owner; each choice a player makes for their own cards is `owned`, and the first player's choices for the table (a tied ally, the Sudden Ambush choice) say so.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 301035:setup:1 (Evil Under the Moon): search the encounter deck for 1 enemy (2 different enemies with 3 or more players) and add it to the staging area; the deck is shuffled after.
  "301035:setup:1 @0.0 SearchMove": { owned: true, note: "Evil Under the Moon, Setup: search the encounter deck and choose an enemy to add to the staging area. The encounter deck is shuffled after.", verb: "Add" },
  "301035:setup:1 @0.2 SearchMove": { owned: true, note: "Evil Under the Moon, Setup, 3 or more players: add a second, different enemy from the encounter deck to the staging area.", verb: "Add" },
  // 301012:forced:1 (Red Harvest): after an enemy engages a player, that player deals 2 damage to a character they control.
  "301012:forced:1 @0 Pick": { owned: true, note: "Red Harvest: an enemy engaged you. Choose a character you control to take 2 damage.", verb: "Damage" },
  // 301018:forced:1 (Spreading Inferno): at the start of the travel phase it discards the location it guards, each player raises their threat by 1 and discards their lowest printed cost ally.
  "301018:forced:1 @0 Pick": { note: "Spreading Inferno: choose the location it guards to discard.", verb: "Discard" },
  "301018:forced:1 @3.0 Pick": { owned: true, note: "Spreading Inferno: choose your ally with the lowest printed cost to discard. A tie is yours to break.", verb: "Discard" },
  // 301020:forced:1 (The Spy Master, Clue side; its side B title is Prison Key, which the sheet's title shows): after the attached hero readies, discard a non-Clue attachment from it.
  "301020:forced:1 @0 Pick": { owned: true, note: "Prison Key Clue: the hero it is attached to readied. Choose a non-Clue attachment on that hero to discard.", verb: "Discard" },
  // 301023:forced:1 (The Horse's Tail, Clue side; its side B title is Rohirric Coins): after the attached hero readies, exhaust another character its controller controls.
  "301023:forced:1 @0 Pick": { owned: true, note: "Rohirric Coins Clue: the hero it is attached to readied. Choose another character you control to exhaust.", verb: "Exhaust" },
  // 301024:travel:1 (The Armoury): each player exhausts the ready character they control with the highest Defense.
  "301024:travel:1 @0.0 Pick": { owned: true, note: "The Armoury, Travel: choose your ready character with the highest Defense to exhaust. A tie is yours to break.", verb: "Exhaust" },
  // 301029:whenRevealed:1 (Misty Street): the first player's highest cost ally is stripped and lies facedown under Misty Street until it leaves play.
  "301029:whenRevealed:1 @1 Pick": {
    owned: true,
    note: "Misty Street: as first player, choose your ally with the highest cost; a tie is yours to break. Its tokens and attachments are discarded and it lies facedown under Misty Street until Misty Street leaves play.",
    verb: "Hold",
  },
  // 301029:shadow:1 (Misty Street, shadow): the defending player discards a non-Clue attachment they control.
  "301029:shadow:1 @0 Pick": { owned: true, note: "Shadow of Misty Street: choose a non-Clue attachment you control to discard.", verb: "Discard" },
  // 301031:shadow:1 (Decrepit Hovel, shadow): discard 1 resource from a hero you control.
  "301031:shadow:1 @0 Pick": { owned: true, note: "Shadow of Decrepit Hovel: choose a hero you control with a resource. 1 resource is discarded from it.", verb: "Discard" },
  // 301032:whenRevealed:1 (Taken by the Night): each player discards the lowest printed cost ally they control; with no ally of printed cost 2 or more discarded, it gains surge.
  "301032:whenRevealed:1 @0.0 Pick": { owned: true, note: "Taken by the Night: choose your ally with the lowest printed cost to discard. A tie is yours to break.", verb: "Discard" },
  // 301033:whenRevealed:1 (False Lead): each player removes a hero with an attached Clue from the quest, then exhausts a ready hero that is not committed.
  "301033:whenRevealed:1 @0.0 Pick": { owned: true, note: "False Lead: choose a questing hero you control with a Clue attached. It is removed from the quest.", verb: "Remove" },
  "301033:whenRevealed:1 @1.0 Pick": { owned: true, note: "False Lead: choose a ready hero you control that is not committed to the quest to exhaust.", verb: "Exhaust" },
  // 301034:whenRevealed:1 (Sudden Ambush): the first player raises their threat by 4, or the topmost enemy of the encounter discard pile engages them and attacks at once.
  "301034:whenRevealed:1 @1 threat": { label: "Raise your threat by 4", caution: ELIMINATES_OWNER(ELIMINATED(4, ELIMINATION_LEVEL)) },
  "301034:whenRevealed:1 @1 attack": { label: "The topmost enemy in the encounter discard pile engages you and attacks now; your ready character with the highest Willpower defends" },
};
