import type { Ask } from "../asks.ts";

// The choice words of The Hobbit (alep-standalone-scenarios part 4), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario alep-the-hobbit --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=alep-the-hobbit` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // Poison and barrel tokens: the sentence says who chooses, the number and the token (progress tokens may stand in for them at the table).
  "503004:whenRevealed:1 @0.0 Each": { owned: true, note: "{card}: choose up to 3 different characters you control, one at a time, to take 1 poison token each. Bilbo Baggins cannot.", verb: "Poison" },
  "503049:action:1 @0 Pick": { owned: true, note: "{card}: choose a character to lose 1 poison token. It costs 2 resources.", verb: "Cure" },
  "503049:action:2 @0 Pick": { owned: true, note: "{card}: choose a character to lose up to 2 poison tokens. It costs 1 Baggins resource.", verb: "Cure" },
  "503051:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose a questing character to take 1 poison token.", verb: "Poison" },
  "503051:whenRevealed:1 @2 Pick": { owned: true, note: "{card}: as first player, choose a character in play to take 1 more poison token. There are 2 to place.", verb: "Poison" },
  "503051:whenRevealed:1 @4 Pick": { owned: true, note: "{card}: as first player, choose a character in play to take the last poison token.", verb: "Poison" },
  "503052:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: choose a ready character with the most poison tokens. It defends against Crazy Cob and exhausts.", verb: "Defend" },
  "503056:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose a hero. It leaves the quest and takes 1 poison token.", verb: "Poison" },
  // Barrels out of Bond: the tokens left to place and the need each card must meet, since a card below it is discarded when the handout ends.
  "503005:whenRevealed:1 @0.0 DistributeBarrels": { owned: true, note: "{card}: put 1 barrel token on a player card you control. {left} left to place. A hero needs 2 tokens to stay, unless it is a Baggins hero. An ally or a player attachment needs 1. A card with fewer is discarded.", title: "{card}: place {left}", verb: "Barrel" },
  // Riddles in the Dark.
  "503003:forced:1 @2.0 Each": { owned: true, note: "{card}: choose up to 5 cards you exhausted for Riddles in the Dark to ready, one at a time.", verb: "Ready" },
  "503041:action:1 @1.0 Each": { owned: true, note: "{card}: spell \"{riddle}\". Choose the characters you control to exhaust, one at a time. Letters still missing: {lacking}. Each one raises your threat by 1.", verb: "Exhaust" },
  "503041:action:1 @1.1 Each": { owned: true, note: "{card}: spell \"{riddle}\". Choose the attachments you control to exhaust, one at a time. Letters still missing: {lacking}. Each one raises your threat by 1.", verb: "Exhaust" },
  // The stage choices.
  "503001:whenRevealed:1 @0 hat": { label: "Add Without a Hat to the staging area and earn Lucky Number" },
  "503001:whenRevealed:1 @0 skip": { label: "Do not add Without a Hat" },
  "503003:resolution:1 @0.0.0 discard": { label: "Discard this character from play" },
  "503003:resolution:2 @1 bears": { label: "Add Two by Two to the staging area and earn Friend of Bears" },
  "503003:resolution:2 @1 skip": { label: "Do not add Two by Two" },
  "503005:resolution:1 @0 Pick": { owned: true, note: "{card}: the Resolution counts the resources on Smaug the Wealthy. Choose Smaug the Wealthy to count them.", verb: "Count" },
  "503006:forced:1 @0.0.hero.0 Pick": { owned: true, note: "{card}: choose a hero you control to discard instead of raising your threat by 5.", verb: "Discard" },
  // Boon actions.
  "503012:action:1 @0 Each": { owned: true, note: "{card}: choose 1 non-unique enemy engaged with a player. It cannot attack that player this phase.", verb: "Choose" },
  "503012:action:1 @1 Each": { owned: true, note: "{card}: choose up to 2 non-unique enemies engaged with players, one at a time. They cannot attack those players this phase.", verb: "Choose" },
  "503014:action:1 @0 503061": { label: "Reveal Beorn" },
  "503014:action:1 @0 503062": { label: "Reveal Giant-sized Wrath" },
  "503014:action:1 @0 both": { label: "Reveal Beorn and Giant-sized Wrath" },
  "503020:action:1 @0 503060": { label: "Reveal Dwarves of Dáin" },
  "503020:action:1 @0 503059": { label: "Reveal Elves of Mirkwood" },
  "503020:action:1 @0 both": { label: "Reveal Dwarves of Dáin and Elves of Mirkwood" },
  "503016:action:1 @0.0 Each": { owned: true, note: "{card}: choose up to 5 cards in your discard pile to return to your deck, one at a time.", verb: "Return" },
  "503016:action:1 @0.1 Pick": { owned: true, note: "{card}: choose a card in your deck to put into your hand. Your deck is shuffled after.", verb: "Take" },
  // Roaring Pines: with B at 4 or more, the first player picks who must do both.
  "503033:forced:1 @0 Pick": { owned: true, note: "{card}: as first player, choose the player who must discard 2 cards and also reveal an encounter card.", verb: "Choose" },
  // Smaug the Wealthy and the Army allies: the first player gives control to a player.
  "503057:whenRevealed:1 @0.2 Pick": { owned: true, note: "{card}: as first player, choose the player who names a card type, then discards the top card of their deck.", verb: "Choose" },
  "503058:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose the player who takes control of Men of the Lake.", verb: "Give" },
  "503059:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose the player who takes control of Elves of Mirkwood. That player reduces their threat by 2.", verb: "Give" },
  "503060:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose the player who takes control of Dwarves of Dáin. That player adds 1 resource to a hero.", verb: "Give" },
  "503061:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: as first player, choose the player who takes control of Beorn.", verb: "Give" },
  "503063:response:1 @1 Pick": { owned: true, note: "{card}: as first player, choose the player who takes control of Great Eagles.", verb: "Give" },
  // Mountain Warg: the shadow card has no effect.
  "503044:forced:1 @0 attack": { label: "Mountain Warg gets +B Attack for this attack" },
};
