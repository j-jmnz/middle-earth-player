import type { Ask } from "../asks.ts";
import { MISTY_MOUNTAIN_GOBLINS_ASKS } from "../misty-mountain-goblins-asks.ts";

// The choice words of Dungeons Deep and Caverns Dim (the-hobbit part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario dungeons-deep-and-caverns-dim --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=dungeons-deep-and-caverns-dim` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 131070:A:1 (Grip, Grab! Pinch, Nab!, When Revealed, a Misty Mountain Goblins card): each player in turn chooses a Goblin enemy from the encounter discard pile to add to the staging area.
  "131070:whenRevealed:1 @0.0 Pick": { owned: true, why: "when revealed,", note: "choose a Goblin enemy from the encounter discard pile to add to the staging area.", verb: "Add" },

  // The riddle cards the first player may answer when one is revealed from the encounter deck (131075:A:2, 131076:A:2, 131077:A:2, 131080:A:2, 131082:A:2): the choice between the riddle and the card's own effect. The waits that follow are worded by words/scenarios/the-hobbit/riddles.ts.
  "131075:whenRevealed:1 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a card type, a sphere and a cost, then discards the top 3 cards of your deck. With no match, Gollum attacks Bilbo." },
  "131075:whenRevealed:1 @0 answer": { label: "Answer the riddle: name a card type, a sphere and a cost. No match: Gollum attacks Bilbo" },
  "131075:whenRevealed:1 @0 resolve": { label: "Resolve Great Gray Wolf as any other card" },
  "131076:whenRevealed:1 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a card type, then discards the top 2 cards of your deck. With no match, Gollum attacks Bilbo." },
  "131076:whenRevealed:1 @0 answer": { label: "Answer the riddle: name a card type. No match: Gollum attacks Bilbo" },
  "131076:whenRevealed:1 @0 resolve": { label: "Resolve Wild Wargs as any other card" },
  "131077:whenRevealed:1 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a sphere, then discards the top card of your deck. With no match, Gollum attacks Bilbo." },
  "131077:whenRevealed:1 @0 answer": { label: "Answer the riddle: name a sphere. No match: Gollum attacks Bilbo" },
  "131077:whenRevealed:1 @0 resolve": { label: "Resolve The Wargs' Glade as any other card" },
  "131080:whenRevealed:2 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a card type and a cost, then discards the top 3 cards of your deck. With no match, Gollum attacks Bilbo." },
  "131080:whenRevealed:2 @0 answer": { label: "Answer the riddle: name a card type and a cost. No match: Gollum attacks Bilbo" },
  "131080:whenRevealed:2 @0 resolve": { label: "Resolve Come Down Little Bird as any other card" },
  "131082:whenRevealed:2 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a card type and a sphere, then discards the top 3 cards of your deck. With no match, Gollum attacks Bilbo." },
  "131082:whenRevealed:2 @0 answer": { label: "Answer the riddle: name a card type and a sphere. No match: Gollum attacks Bilbo" },
  "131082:whenRevealed:2 @0 resolve": { label: "Resolve Hiding in the Trees as any other card" },

  ...MISTY_MOUNTAIN_GOBLINS_ASKS,

  // 905703:A:1 (Wicked Wolf): dealt a shadow card with a riddle, the defending player exhausts a ready character he controls, before the attack.
  "905703:forced:1 @1 Pick": { owned: true, why: "it was dealt a shadow card with a riddle.", note: "Choose a ready character you control to exhaust.", verb: "Exhaust" },

  // 905706:A:1 (Fallen Stones, Travel): the first player chooses X, 0 to 3 Baggins resources to spend from Bilbo's pool, and each ready character takes 3 damage less X.
  "905706:travel:1 @2 ChooseX": {
    owned: true,
    bind: { pool: { stat: "resources", ofNamed: "Bilbo Baggins" } },
    note: "Choose X, from 0 to 3 and no more than the {pool} resources in Bilbo Baggins' pool. Bilbo spends X of them, and each ready character takes 3 damage less X.",
    xRows: { label: "Spend {x}: each ready character takes {damage}", less: { name: "damage", of: 3, min: 0, unit: "damage" } },
  },
  "905706:travel:1 @3 Pick": { owned: true, note: "{card}: Bilbo Baggins' pool pays the X resources.", verb: "Pay" },
  "905706:travel:1 @4 SpendResources": { owned: true, note: "{card}: Bilbo Baggins' pool pays the X resources.", verb: "Pay" },

  // The riddles of the Nightmare cards (905706:A:2, 905707:A:2, 905708:A:2): the choice between the riddle and the card's own effect. The waits that follow are worded by words/scenarios/the-hobbit/riddles.ts.
  "905706:whenRevealed:1 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names the title of one of your cards, then discards the top 5 cards of your deck. With no match, Gollum attacks Bilbo." },
  "905706:whenRevealed:1 @0 answer": { label: "Answer the riddle: name a card title. No match: Gollum attacks Bilbo" },
  "905706:whenRevealed:1 @0 resolve": { label: "Resolve Fallen Stones as any other card" },
  "905707:whenRevealed:2 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a sphere, a cost and a card type, then discards the top 3 cards of your deck. With no match, Gollum attacks Bilbo." },
  "905707:whenRevealed:2 @0 answer": { label: "Answer the riddle: name a sphere, a cost and a card type. No match: Gollum attacks Bilbo" },
  "905707:whenRevealed:2 @0 resolve": { label: "Resolve Where Isss It? as any other card" },
  "905708:whenRevealed:2 @0 Choose": { owned: true, why: "answer its riddle, or resolve the card as any other card?", note: "The riddle names a Trait of one of your cards, then discards the top card of your deck. With no match, Gollum attacks Bilbo." },
  "905708:whenRevealed:2 @0 answer": { label: "Answer the riddle: name a Trait. No match: Gollum attacks Bilbo" },
  "905708:whenRevealed:2 @0 resolve": { label: "Resolve We Hates It! as any other card" },

  // 905707:A:1 (Where Isss It?): the first player discards 2 resources from Bilbo's pool, or Gollum makes an attack against Bilbo, dealt a shadow card (the attack row is worded by words/scenarios/the-hobbit/riddles.ts).
  "905707:whenRevealed:1 @0 Choose": { owned: true, note: "Where Isss It?: discard 2 resources from Bilbo Baggins' pool, or Gollum attacks Bilbo Baggins." },
  "905707:whenRevealed:1 @0 discard": { label: "Discard 2 resources from Bilbo Baggins' pool" },
  "905707:whenRevealed:1 @0.discard.0 Pick": { owned: true, note: "{card}: Bilbo Baggins' pool loses 2 resources.", verb: "Discard" },
};
