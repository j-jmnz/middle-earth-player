import type { PickSpec } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";
import { DESTROYED_BY, ELIMINATES_OWNER, type When } from "../asks-conditions.ts";
import { vengeanceOfMordorAsks } from "../mordor-asks.ts";

// The choice words of The Land of Sorrow (vengeance-of-mordor part 8), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-land-of-sorrow --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-land-of-sorrow` prints each sentence.
// The first player answers for the group at the Guard's archery damage and the Whip's tie, so those sentences are not owned and the sheet adds who chooses; Edrahil and Farin are the first player's, so their Responses are owned. Borlach's excess damage, the Whip's Forced, Working Fields and Cruelty of Mordor are one player's own choice.
// A Captive that leaves play loses the game (Edrahil, Arador, Farin; 22124:A:3, 22125:A:3, 22126:A:3), so each damage row that destroys one arms a caution. Cruelty of Mordor's damage row (1 damage to each damaged character you control) arms the same caution when a damaged Captive you control has 1 hit point left, and "destroys a character" for another; its threat row arms the elimination caution (1 threat for each damaged character).
const MY_DAMAGED: PickSpec = { type: "character", control: "you", damaged: true };
const LOSING_CAPTIVE: When = { kind: "matches", card: "picked", pick: { type: "character", control: "any", names: ["Edrahil", "Arador", "Farin"] } };
// A damaged character the asked player controls with 1 hit point left (or less): 1 more damage destroys it; the Captive form loses the game.
const ONE_LEFT: PickSpec = { ...MY_DAMAGED, maxHitPointsLeft: 1 };
const CAPTIVE_ONE_LEFT: PickSpec = { ...ONE_LEFT, names: ["Edrahil", "Arador", "Farin"] };
// The picked Captive that would be destroyed by `damage` more damage: the players lose the game.
const CAPTIVE_LOST = (damage: number): When => ({ kind: "all", conditions: [LOSING_CAPTIVE, DESTROYED_BY(damage)] }) as When;
// Exactly 1 damaged character the asked player controls (the singular label of Cruelty of Mordor's damage row).
const ONE_DAMAGED: When = { kind: "all", conditions: [{ kind: "less", left: { count: MY_DAMAGED }, right: 2 }, { kind: "less", left: 0, right: { count: MY_DAMAGED } }] } as When;
const CAUTION_1 = { when: DESTROYED_BY(1), text: [{ when: CAPTIVE_LOST(1), text: "Tap again: the damage destroys {picked}, a Captive, and the players lose the game" }, { text: "Tap again: {picked} is destroyed" }] };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 21022, 21023 (When Revealed), 21029 (Forced, no more than 6 characters ready): the shared words.
  ...vengeanceOfMordorAsks("21022", "21023", "21029"),

  // 22120:A:3 (Forced after Borlach attacks and destroys a character): the defending player assigns the excess damage among the characters he controls, 1 at a time.
  "22120:forced:1 @0 AssignDamage": { owned: true, why: "it destroyed a character.", note: "Assign {left} excess damage among the characters you control, 1 at a time.", verb: "Assign", caution: CAUTION_1 },

  // 22124:A:2 (Response after Edrahil quests successfully): choose a player to draw 1 card.
  "22124:response:1 @0 Pick": { owned: true, why: "Edrahil quested successfully.", note: "Choose the player who draws 1 card.", verb: "Draw" },

  // 22126:A:2 (Response after Farin is declared as an attacker): deal 1 damage to an enemy engaged with a player.
  "22126:response:1 @0 Pick": { owned: true, why: "Farin attacks.", note: "Choose an enemy engaged with a player to take 1 damage.", verb: "Damage" },

  // 22127:A:2 (When Revealed): the first player assigns X damage among the characters in play, X the archery total.
  "22127:whenRevealed:1 @0 AssignDamage": { note: "Easterling Guard: assign {left} damage (the archery total) among the characters in play, 1 at a time.", verb: "Assign", caution: CAUTION_1 },

  // 22129:A:2 (Travel): each player deals 1 damage to a character he controls.
  "22129:travel:1 @0.0 Pick": { owned: true, why: "the players travelled here.", note: "Choose a character you control to take 1 damage.", verb: "Assign", caution: CAUTION_1 },

  // 22131:A:2 (Forced when the attached enemy attacks): the defending player deals 1 damage to an exhausted character he controls.
  "22131:forced:1 @0 Pick": { owned: true, why: "the enemy with the Whip attacks.", note: "Choose an exhausted character you control to take 1 damage.", verb: "Assign", caution: CAUTION_1 },
  // 22131:A:3 (When Revealed): attach to the Easterling enemy with the lowest engagement cost; the first player chooses among those tied.
  "22131:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} Easterling enemies are tied for the lowest engagement cost. Choose the one it attaches to.",
    bind: { tied: { count: { type: "enemy", control: "any", staging: true, trait: "Easterling", lowestEngagementCost: true } } },
    verb: "Attach",
  },

  // 22132:A:1 (When Revealed): each player deals 1 damage to a character he controls, then chooses: 1 damage to each damaged character he controls, or 1 threat for each.
  "22132:whenRevealed:1 @0.0 Pick": { owned: true, why: "it was revealed.", note: "Choose a character you control to take 1 damage.", verb: "Assign", caution: CAUTION_1 },
  "22132:whenRevealed:1 @1.0 Choose": { owned: true, why: "it was revealed.", note: "Deal 1 damage to each damaged character you control, or raise your threat by 1 for each." },
  "22132:whenRevealed:1 @1.0 damage": {
    label: [{ when: ONE_DAMAGED, text: "Deal 1 damage to your {n} damaged character" }, { text: "Deal 1 damage to each of your {n} damaged characters" }],
    bind: { n: { count: MY_DAMAGED } },
    caution: {
      when: { kind: "canPick", pick: ONE_LEFT },
      text: [{ when: { kind: "canPick", pick: CAPTIVE_ONE_LEFT }, text: "Tap again: the damage destroys a Captive, and the players lose the game" }, { text: "Tap again: the damage destroys a character you control" }],
    },
  },
  "22132:whenRevealed:1 @1.0 threat": { label: "Raise your threat by {n}, 1 for each damaged character", bind: { n: { count: MY_DAMAGED } }, caution: ELIMINATES_OWNER({ kind: "raiseEliminates", raise: { count: MY_DAMAGED } }) },
};
