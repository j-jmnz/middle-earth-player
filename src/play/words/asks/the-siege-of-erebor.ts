import type { Ask } from "../asks.ts";

// The choice words of The Siege of Erebor (alep-standalone-scenarios part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-siege-of-erebor --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-siege-of-erebor` prints each sentence.
export const ASKS: Readonly<Record<string, Ask>> = {
  // Picks: each names the player who chooses and the stage the choice is about.
  "502003:forced:1 @0.0 Pick": { owned: true, note: "{card} is abandoned: choose the ally you control with the highest printed cost to discard.", verb: "Discard" },
  "502004:response:1 @0.here.0 Pick": { owned: true, note: "{card}: choose an enemy in the staging area of your stage, to take 4 damage.", verb: "Assign" },
  "502004:response:1 @0.anywhere.0 Pick": { owned: true, note: "{card}: choose an enemy in the staging area of any stage to take 2 damage.", verb: "Assign" },
  "502004:forced:1 @0.0 Pick": { owned: true, note: "{card} is abandoned: choose a hero you control to discard.", verb: "Discard" },
  "502008:action:1 @0.progress.0 Pick": { owned: true, note: "{card}: choose a location in the staging area or active at its stage to place 2 progress on.", verb: "Place" },
  "502009:response:2 @1 Pick": { owned: true, note: "{card}: choose a hero you control to take the damage Erebor would take.", verb: "Assign" },
  "502015:forced:1 @0.damage.0 Pick": { owned: true, note: "{card}: choose a hero you control to take 4 damage.", verb: "Assign" },
  "502023:forced:1 @0.0.cancel.0 Pick": { owned: true, note: "{card}: choose an ally you control to discard. The damage to The Riverlands is canceled.", verb: "Discard" },
  "502026:response:2 @0.0 Pick": { owned: true, note: "{card}: choose a hero you control to add 2 resources to.", verb: "Add" },
  "502026:shadow:1 @0 Pick": { owned: true, note: "{card}: choose a hero you control to add 2 resources to.", verb: "Add" },
  // 502008:action:1 (Iron Hills Reinforcements): any player at any stage exhausts it to choose 1: progress on a location at its stage, heal its stage's main quest, or move it one stage east or west.
  "502008:action:1 @0 heal": { label: "Heal 1 damage from the main quest at its stage" },
  "502008:action:1 @0 east": { label: "Move Iron Hills Reinforcements one stage east" },
  "502008:action:1 @0 west": { label: "Move Iron Hills Reinforcements one stage west" },
  // 502012:shadow:1 (Rhûn Vanguard, shadow): either engage it or add it to the eastmost staging area (the eastmost stage in play).
  "502012:shadow:1 @0 engage": { label: "Rhûn Vanguard engages you" },
  "502012:shadow:1 @0 east": { label: "Add Rhûn Vanguard to the eastmost staging area" },
  // 502015:forced:1 (Balchoth Avenger): after it damages a character, it moves one stage west or 4 damage goes on a hero.
  "502015:forced:1 @0 west": { label: "Balchoth Avenger moves one stage west" },
  // 502019:shadow:1 (City Walls, shadow): either 1 damage to the main quest, or the attacker gets +2 Attack.
  "502019:shadow:1 @0 damage": { label: "Deal 1 damage to the main quest at your stage" },
  // 502023:shadow:1 (The Desolation of Smaug, shadow): 1 damage to the defending character or the main quest.
  "502023:shadow:1 @0 quest": { label: "Deal 1 damage to the main quest at your stage" },
  // 502028:whenRevealed:1 (Flanked!): the enemy discarded goes to Erebor's or Dale's staging area.
  "502028:whenRevealed:1 @1 erebor": { label: "Add the enemy to Erebor's staging area, the westmost stage" },
  "502028:whenRevealed:1 @1 dale": { label: "Add the enemy to Dale's staging area" },
  // 502028:shadow:1 (Flanked!, shadow): after the attack, the attacker moves one stage west or attacks you again.
  "502028:shadow:1 @0.0 west": { label: "The attacking enemy moves one stage west" },
  // 502031:whenRevealed:1 (Fight or Flight): each player chooses: damage to each exhausted character they control, or 1 damage to their stage's main quest.
  "502031:whenRevealed:1 @0.0 quest": { label: "Deal 1 damage to the main quest at your stage" },
};
