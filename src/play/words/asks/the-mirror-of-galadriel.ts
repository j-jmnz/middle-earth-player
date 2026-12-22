import type { Ask } from "../asks.ts";

// The choice words of The Mirror of Galadriel (alep-standalone-scenarios part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-mirror-of-galadriel --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-mirror-of-galadriel` prints each sentence.
// Not here, by design: the module choice at Setup (the Scenario, Villain, Wave 1 and Wave 2 objectives) is a choice among the objective cards themselves, so each row is a card and its title; the options the engine builds while a game runs
// (`double<N>` of The One Ring, `discard` and `retreat` of an attachment, `engage` and `stay` of a wave card, the heroes that pay for a card from a deck top) are worded by the families' sentences and `src/play/words/alep/mirror.ts`.
export const ASKS: Readonly<Record<string, Ask>> = {
  // The One Ring's first bearer: the first player chooses (505020:A:1, 506069:A:1); with no hero of the kind, any hero.
  "505020:setup:1 @0 Pick": { owned: true, note: "{card}: as first player, choose a Gondor hero to bear The One Ring, Tempting side up.", verb: "Bear" },
  "505020:setup:1 @1 Pick": { owned: true, note: "{card}: as first player, choose a hero to bear The One Ring, Tempting side up. No hero has the Gondor trait.", verb: "Bear" },
  "506069:setup:1 @0 Pick": { owned: true, note: "{card}: as first player, choose a Hobbit hero to bear The One Ring, Tempting side up.", verb: "Bear" },
  "506069:setup:1 @1 Pick": { owned: true, note: "{card}: as first player, choose a hero to bear The One Ring, Tempting side up. No hero has the Hobbit trait.", verb: "Bear" },
  "506072:setup:1 @1 Pick": { owned: true, note: "{card}: Gandalf is in play. Choose him to bear The One Ring, Tempting side up.", verb: "Bear" },
  // Deserter treacheries: the player who revealed the card chooses the character that turns.
  "505058:whenRevealed:1 @0 Pick": { owned: true, note: "{card}: choose the Deserter you control with the highest Attack. It gains Turncoat and attacks you.", verb: "Turn" },
  "505058:whenRevealed:1 @1 Pick": { owned: true, note: "{card}: you control no Deserter. Choose any character you control. It gains Turncoat and attacks you.", verb: "Turn" },
  "505059:whenRevealed:1 @1 Pick": { owned: true, note: "{card}: choose Sauron. He makes an immediate attack against you, and Deserters cannot defend.", verb: "Attack" },
  // Locations and their shadow cards.
  "505050:travel:1 @1 Pick": { owned: true, note: "{card}: choose an ally from your hand to attach to Guard Tower. It counts as out of play, and Guard Tower gets quest points equal to its Defense.", verb: "Attach" },
  "506073:shadow:1 @0 Pick": { owned: true, note: "{card}: choose The Ring Stays in the Shire to take Threat tokens. It takes 1, or 3 if you have no active location.", verb: "Place" },
  "506074:travel:1 @1 Pick": { owned: true, note: "{card}: choose The Ring Stays in the Shire. Discard as many cards from the top of the encounter deck as it has Threat tokens.", verb: "Count" },
  "506074:travel:1 @3.0 Pick": { owned: true, note: "{card}: choose a treachery from those discarded now. You reveal it. Each player takes a different one.", verb: "Reveal" },
  "506076:travel:1 @0 Pick": { owned: true, note: "{card}: choose an enemy engaged with you to be dealt 1 shadow card. It is the cost of this travel.", verb: "Deal" },
  "506063:response:1 @0 Pick": { owned: true, note: "{card}: choose your active location to lose 1 progress.", verb: "Remove" },
  "506064:action:1 @0 Pick": { owned: true, note: "{card}: choose a player. Discard each shadow card dealt to the enemies engaged with that player. Fireworks goes to the victory display.", verb: "Choose" },
  // The Shire treacheries.
  "506084:whenRevealed:1 @0.0.shadow.0 Pick": { owned: true, note: "{card}: choose an enemy with no shadow card to be dealt one. This is the first of 3 times.", verb: "Deal" },
  "506084:whenRevealed:1 @0.1.shadow.0 Pick": { owned: true, note: "{card}: choose an enemy with no shadow card to be dealt one. This is the second of 3 times.", verb: "Deal" },
  "506084:whenRevealed:1 @0.2.shadow.0 Pick": { owned: true, note: "{card}: choose an enemy with no shadow card to be dealt one. This is the last of 3 times.", verb: "Deal" },
  "506086:whenRevealed:1 @0.0.0 Pick": { owned: true, note: "{card}: choose an enemy to take 1 resource from a hero you control. Each hero with resources moves 1.", verb: "Give" },
  // Perp Lewis (505042:B:2): after engaging a Brigand enemy, the player retreats or raises the Threat of their active location.
  "505042:forced:1 @0 threat": { label: "Give your active location +2 Threat for this round" },
  "505042:forced:1 @0.threat.0 Pick": { owned: true, note: "{card}: choose your active location. It gets +2 Threat until the end of the round.", verb: "Raise" },
  // The Wight's Forced: the two ways to answer an attack that destroyed nothing.
  "506070:forced:1 @0 protect": { label: "The Wight cannot take damage this round" },
};
