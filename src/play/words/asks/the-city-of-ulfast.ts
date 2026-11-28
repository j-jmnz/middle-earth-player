import type { Amount, Condition, PickSpec } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";
import { ACTIVE_THREAT, ANY_SEAT_ELIMINATED, ELIMINATES_ANY, ELIMINATES_OWNER, NO_ACTIVE_LOCATION } from "../asks-conditions.ts";

// The choice words of The City of Ulfast (vengeance-of-mordor part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-city-of-ulfast --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-city-of-ulfast` prints each sentence.
// Each player answers for their own choice, so a Choose is owned; the first player answers for all at Patrolling the Streets. Every City Guard attack names the enemy, the player attacked and the Attack read now. A raise that can take a player to the elimination level arms a caution on its row.
const CITY_GUARD: PickSpec = { type: "enemy", control: "any", staging: true, names: ["City Guard"] };
const GUARD = { guard: { pick: CITY_GUARD, otherwise: "City Guard" } } as const;
// The printed X: 1 more than the number of resources on the main quest.
const QUEST_X: Amount = { stat: "resources", of: "questStage", plus: 1 };
// We've Been Seen: 1 more than the allies the player asked controls.
const ALLIES_X: Amount = { count: { type: "ally", control: "you" }, plus: 1 };
const ELIMINATED_BY_FIVE: Condition = { kind: "raiseEliminates", raise: 5 };
const ELIMINATED_BY_ALLIES: Condition = { kind: "raiseEliminates", raise: ALLIES_X };
const ANY_ELIMINATED_BY_X = ANY_SEAT_ELIMINATED(QUEST_X);
const ATTACK_PICK: Ask = { owned: true, why: "attack.", named: GUARD, note: "{guard} attacks {owner} from the staging area now ({guardAttack} Attack). Choose it.", verb: "Attack" };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 22038:A:2 (Forced after Ulfast Sentry engages you): place 1 resource on the main quest, or Ulfast Sentry makes an attack against you.
  "22038:forced:1 @0 Choose": { owned: true, why: "it engaged you.", note: "Place 1 resource on the main quest, or it attacks you now." },
  "22038:forced:1 @0 resource": { label: "Place 1 resource on the main quest" },
  "22038:forced:1 @0 attack": { label: "{card} attacks {owner} now ({attack} Attack)", bind: { attack: { stat: "attack", of: "self" } } },

  // 21040:A:1 (When Revealed, Servants of Sauron): the first player chooses for all: each player raises threat by the active location's Threat, or Messenger from Mordor attacks the first player.
  "21040:whenRevealed:1 @0 Choose": { note: "{card}: {owner} chooses for all the players. Either each player raises their threat by the active location's Threat, or it attacks the first player now." },
  "21040:whenRevealed:1 @0 threat": {
    label: [
      { when: NO_ACTIVE_LOCATION, text: "Each player raises threat by 0 (no active location)" },
      { text: "Each player raises threat by {raise}" },
    ],
    bind: { raise: ACTIVE_THREAT },
    caution: ELIMINATES_ANY(ANY_SEAT_ELIMINATED(ACTIVE_THREAT)),
  },
  "21040:whenRevealed:1 @0 attack": { label: "{card} attacks {owner} now ({attack} Attack)", bind: { attack: { stat: "attack", of: "self" } } },

  // 21042:A:3 (Shadow, Under Guard): the defending player raises their threat by 2, or the attacking enemy cannot take damage this round.
  "21042:shadow:1 @0 Choose": { owned: true, why: "shadow effect.", note: "Raise your threat by 2, or the attacking enemy takes no damage this round." },
  "21042:shadow:1 @0 threat": { label: "Raise your threat by 2", caution: ELIMINATES_OWNER({ kind: "raiseEliminates", raise: 2 }) },
  "21042:shadow:1 @0 damage": { label: "{host} takes no damage this round" },

  // 22042:A:2 (Travel): City Guard attacks the first player.
  "22042:travel:1 @0 Pick": { ...ATTACK_PICK, why: "travel cost." },

  // 22045:A:1 (When Revealed): attach to City Guard.
  "22045:whenRevealed:1 @0 Pick": { note: "{card}: choose {guard}, the enemy it attaches to. It gets -10 engagement cost.", named: GUARD, verb: "Attach" },

  // 22046:A:1 (When Revealed): each player chooses: City Guard attacks them, or they raise threat by 1 more than their allies.
  "22046:whenRevealed:1 @0.0 Choose": { owned: true, why: "it was revealed.", note: "Either City Guard attacks you now, or you raise your threat by 1 more than the number of allies you control." },
  "22046:whenRevealed:1 @0.0 attack": { label: "{guard} attacks {owner} now ({guardAttack} Attack)", named: GUARD },
  "22046:whenRevealed:1 @0.0 threat": { label: "Raise your threat by {raise} (allies + 1)", bind: { raise: ALLIES_X }, caution: ELIMINATES_OWNER(ELIMINATED_BY_ALLIES) },
  "22046:whenRevealed:1 @0.0.attack.0 Pick": { ...ATTACK_PICK, why: "it was revealed." },

  // 22047:A:1 (When Revealed): after 1 resource goes on the main quest, the first player chooses for all: no progress on the main quest this phase, or each player raises threat by X.
  "22047:whenRevealed:1 @1 Choose": { note: "{card}: {owner} chooses for all the players. Either no progress on the main quest this phase, or each player raises threat by 1 more than its resources." },
  "22047:whenRevealed:1 @1 noProgress": { label: "No progress on the main quest this phase" },
  "22047:whenRevealed:1 @1 threat": {
    label: "Each player raises threat by {raise}",
    bind: { raise: QUEST_X },
    caution: ELIMINATES_ANY(ANY_ELIMINATED_BY_X),
  },

  // 22048:A:2 (Response after Cat and Mouse is defeated): each player may discard a non-unique enemy engaged with them.
  "22048:response:1 @0.0 Each": { owned: true, why: "discard an enemy.", note: "Choose a non-unique enemy engaged with you to discard, or Done to keep them all.", verb: "Discard" },

  // 22050:A:1 (Setup): each player adds a different location from the encounter deck to the staging area.
  "22050:setup:1 @0.0 SearchMove": { owned: true, note: "choose a location from the encounter deck, different from the other players' locations, to add to the staging area at Setup.", verb: "Add", rowStats: ["threat", "questPoints"] },

  // 22051:A:1 (When Revealed): each player raises threat by 5, or reveals an encounter card.
  "22051:whenRevealed:1 @0.0 Choose": { owned: true, why: "it was revealed.", note: "Either raise your threat by 5, or reveal 1 encounter card." },
  "22051:whenRevealed:1 @0.0 threat": { label: "Raise your threat by 5", caution: ELIMINATES_OWNER(ELIMINATED_BY_FIVE) },
  "22051:whenRevealed:1 @0.0 reveal": { label: "Reveal 1 encounter card" },

  // 22052:A:1 (When Revealed): each player raises threat by 5, or City Guard makes an immediate attack against them.
  "22052:whenRevealed:1 @0.0 Choose": { owned: true, why: "it was revealed.", note: "Either raise your threat by 5, or City Guard attacks you now." },
  "22052:whenRevealed:1 @0.0 threat": { label: "Raise your threat by 5", caution: ELIMINATES_OWNER(ELIMINATED_BY_FIVE) },
  "22052:whenRevealed:1 @0.0 attack": { label: "{guard} attacks {owner} now ({guardAttack} Attack)", named: GUARD },
  "22052:whenRevealed:1 @0.0.attack.0 Pick": { ...ATTACK_PICK, why: "it was revealed." },
};
