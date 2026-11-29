import type { Ask } from "../asks.ts";
import type { When } from "../asks-conditions.ts";
import { vengeanceOfMordorAsks } from "../mordor-asks.ts";

// The choice words of The Fortress of Nurn (vengeance-of-mordor part 9), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-fortress-of-nurn --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-fortress-of-nurn` prints each sentence.
// The B faces of Storm the Castle stay hidden until a flip: no sentence here names one. A card a player put under a Castle side quest is named only to its owner (the Dungeons' Response lists the asked player's own facedown cards).
// Damage that destroys the player's last hero eliminates them: those rows arm a caution. No row here raises a threat.
const CASTLE_VICTORY = { type: "card", control: "any", from: "victory", cardType: "encounter-side-quest", trait: "Castle" } as const;
// X is 1 more than the Castle side quests in the victory display (Plaza of Nurn).
const X = { count: CASTLE_VICTORY, plus: 1 } as const;
// The picked character is the last hero the player controls and one more damage destroys it.
const LAST_HERO_DESTROYED: When = {
  kind: "all",
  conditions: [
    { kind: "matches", card: "picked", pick: { type: "hero", control: "any" } },
    { kind: "count", pick: { type: "hero", control: "you" }, max: 1 },
    { kind: "less", left: { stat: "hitPoints", of: "picked" }, right: { stat: "damage", of: "picked", plus: 2 } },
  ],
} as When;
const LAST_HERO_LOST = "Tap again: 1 more damage destroys your last hero and eliminates you. If you are the last player, the game is lost";

export const ASKS: Readonly<Record<string, Ask>> = {
  // 21059:A:1 (Ulchor's Rage), 21060:A:2 (Fanaticism) and 21068:A:1 (the hand discard) are shared with the Temple of Doom.
  ...vengeanceOfMordorAsks("21059", "21060", "21068"),

  // 22149:A:1 (Forced after Soldier of Nurn attacks) and 22149:A:2 (Shadow, if the attack destroys a character): the player places 1 card from their hand facedown under a Castle side quest of their choice.
  "22149:forced:1 @0 Pick": { owned: true, why: "it attacked.", note: "Choose 1 card from your hand to place facedown under a Castle side quest.", verb: "Place" },
  "22149:forced:1 @1 Pick": { owned: true, why: "it attacked.", note: "Choose the Castle side quest to place the card under, facedown. Only you will know it.", verb: "Place under" },
  "22149:shadow:1 @1.0 Pick": { owned: true, why: "its attack destroyed a character.", note: "Choose 1 card from your hand to place facedown under a Castle side quest.", verb: "Place" },
  "22149:shadow:1 @1.1 Pick": { owned: true, why: "its attack destroyed a character.", note: "Choose the Castle side quest to place the card under, facedown. Only you will know it.", verb: "Place under" },

  // 22150:A:1 (Easterling Mercenary, When Revealed): the first player chooses for all.
  "22150:whenRevealed:1 @0 Choose": { note: "{card}: {owner} chooses for all the players. Either reveal 1 more encounter card, or no progress can be placed on the current quest this phase." },
  "22150:whenRevealed:1 @0 reveal": { label: "Reveal 1 more encounter card" },
  "22150:whenRevealed:1 @0 noProgress": { label: "No progress on the current quest until the end of the phase" },

  // 22151:A:2 (Mordor Olog-hai, Forced after it destroys a character you control): you exhaust a character you control.
  "22151:forced:1 @0 Pick": { owned: true, why: "it destroyed a character you control.", note: "Choose a ready character you control to exhaust.", verb: "Exhaust" },

  // 22152:A:2 (Guard Dogs, Forced after it engages you): 1 damage to a character you control.
  "22152:forced:1 @0 Pick": { owned: true, why: "it engaged you.", note: "Choose a character you control to take 1 damage.", verb: "Damage", caution: { when: LAST_HERO_DESTROYED, text: LAST_HERO_LOST } },

  // 22153:A:2 (Fortress Walls, Travel): each player places 1 card from their hand facedown under a Castle side quest.
  "22153:travel:1 @0.0 Pick": { owned: true, why: "to travel here.", note: "Choose 1 card from your hand to place facedown under a Castle side quest.", verb: "Place" },
  "22153:travel:1 @0.1 Pick": { owned: true, why: "to travel here.", note: "Choose the Castle side quest to place the card under, facedown. Only you will know it.", verb: "Place under" },

  // 22154:A:2 (Guard Tower, Travel): each player exhausts a character they control.
  "22154:travel:1 @0 EachExhaustsOne": { owned: true, why: "to travel here.", note: "Choose a ready character you control to exhaust.", verb: "Exhaust" },

  // 22155:A:2 (Plaza of Nurn, Travel): each player assigns X damage among the characters they control, X 1 more than the Castle side quests in the victory display.
  "22155:travel:1 @0 AssignDamage": { owned: true, note: "Plaza of Nurn: assign {x} damage (1 more than the Castle side quests in the victory display) among the characters you control ({left} left).", bind: { x: X }, verb: "Assign", title: "Assign {left}: {card}", caution: { when: LAST_HERO_DESTROYED, text: LAST_HERO_LOST } },

  // 22156:A:2 (Determined Defense, Shadow): you exhaust a character you control.
  "22156:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Choose a ready character you control to exhaust.", verb: "Exhaust" },

  // 22157:A:1 (The Dark Lord's Reach, When Revealed): the first player discards an attachment from each character that took damage, one character at a time. A:2 (Shadow): you discard an attachment you control.
  "22157:whenRevealed:1 @0 DamageExhaustedDiscardAttachment": { note: "{card}: {owner} chooses 1 attachment to discard from a character that took damage, one character at a time.", verb: "Discard" },
  "22157:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Choose an attachment you control to discard.", verb: "Discard" },

  // 22158:A:3 (The Dungeons of Dol Rhugar, Response when defeated): the first player chooses a Castle side quest; each player adds 1 of their own facedown cards under it to their hand.
  "22158:response:1 @0 Pick": { note: "{card} was defeated: {owner} chooses a Castle side quest. Each player then adds 1 of their own facedown cards under it to their hand.", verb: "Choose" },
  "22158:response:1 @1.0 TakeFromUnderPicked": { owned: true, why: "it was defeated.", note: "Choose 1 of your facedown cards under the Castle side quest to add to your hand.", verb: "Take" },

  // 22160:A:1 (The Final Confrontation, When Revealed): Thane Ulchor attacks each player in turn.
  "22160:whenRevealed:1 @2.0 Pick": {
    note: "{card}: choose Thane Ulchor. He attacks {owner} now ({ulchorAttack} Attack).",
    named: { ulchor: { pick: { type: "enemy", control: "any", names: ["Thane Ulchor"], staging: true }, otherwise: "Thane Ulchor" } },
    verb: "Attack",
  },
};
