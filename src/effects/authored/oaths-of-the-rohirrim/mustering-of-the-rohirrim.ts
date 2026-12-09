import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

import { CANNOT_BE_CANCELED, EACH_PLAYER, EITHER_TOKEN_OR, IRENSAGA, ORATORS_HALL, ORC_HOST_REMNANT, PLACE_TOKEN, REMOVE_TOKEN, ROHAN_ENEMY, SELF_FLAG, TOKEN_ON_MASSING } from "./mustering-of-the-rohirrim-kit.ts";
import { QUEST_RECORDS } from "./mustering-of-the-rohirrim-quest.ts";
import { SIDE_QUEST_RECORDS } from "./mustering-of-the-rohirrim-side-quests.ts";

// Records for Mustering of the Rohirrim (Oaths of the Rohirrim part 5, fan-made; no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json); the keyword lines (Surge, Vast, Immune, Indestructible) and Cannot have attachments on the Warchief are read from the
// cards or a template. The quest cards are in mustering-of-the-rohirrim-quest.ts, the three Mustering side quests in mustering-of-the-rohirrim-side-quests.ts, the shared pieces in mustering-of-the-rohirrim-kit.ts. The Massing deck, the Massing check and the flips are the eorl family's
// (src/rules/families/eorl/massing); the readings of each line are in docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md.
// Rules: rr.forced, rr.constant-ability, rr.reveal, rr.engaged, rr.defending-player, rr.the-word-choose, rr.cancel, rr.victory, rr.step-5-1, rr.step-6-4b, rr.search, rr.immune (data/rules/entries.json).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ENGAGED: Condition = { kind: "sourceIn", zone: "engaged" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const END_OF_ROUND = { timing: "forced", trigger: "endOfRound" } as const satisfies Partial<Effect>;
const BEGINNING_OF_ENCOUNTER = { timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Encounter" } } as const satisfies Partial<Effect>;
const HOST_IS_ENEMY: Condition = { kind: "matches", card: "host", pick: { type: "enemy", control: "any", staging: true } };
/** "After <this enemy> attacks": the attack has ended (rr.after); the event's seat is the defending player, who is the actor of the effect. */
const AFTER_ATTACK = { timing: "forced", trigger: "attackResolved", subject: "self" } as const satisfies Partial<Effect>;
const ADD_TO_VICTORY: Effect["instructions"][number] = { verb: "AddSourceToVictory" };
/** "The enemy in play with the lowest engagement cost without a copy of Cutthroat's Strike attached": the first player chooses among those tied. */
const LOWEST_WITHOUT_COPY: PickSpec = { type: "enemy", control: "any", staging: true, hasAttachment: { names: ["Cutthroat’s Strike"], none: true }, who: "firstPlayer", lowestEngagementCost: true };

const ENEMIES: readonly Effect[] = [
  // 305155 Raven Clan Warchief (Cannot have attachments is the template's). A:2 each attack, an additional or immediate one too, puts a token on Massing at the Isen as it begins. A:3 when he is defeated he and the encounter discard pile are shuffled into the encounter deck.
  { id: "305155:forced:1", cardCode: "305155", lines: ["305155:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [PLACE_TOKEN] },
  { id: "305155:forced:2", cardCode: "305155", lines: ["305155:A:3"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "ShuffleSelfIntoEncounterDeck" }] },
  // 305160 Orc-host Remnant. A:1 X (its Threat and its Attack) is the damage on it; no attachments; only the engaged player declares attackers or defenders against it. A:2 after any damage it returns to the staging area, keeping the damage.
  {
    id: "305160:constant:1",
    cardCode: ORC_HOST_REMNANT,
    lines: ["305160:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "damage", of: "self" }, until: "whileSourceInPlay", target: "self" }, SELF_FLAG("attackPerDamage"), SELF_FLAG("cannotHaveAttachments"), SELF_FLAG("attackOnlyByEngaged"), SELF_FLAG("defendOnlyByEngaged")],
  },
  { id: "305160:forced:1", cardCode: ORC_HOST_REMNANT, lines: ["305160:A:2"], timing: "forced", trigger: "damaged", subject: "self", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] },
  // 305161 Curuwyn the Whisperer. A:1 at the beginning of the encounter phase he engages the player with the highest threat (the first player breaks a tie). A:2 after he attacks the defending player either places a token on Massing at the Isen or raises their threat by 4.
  { id: "305161:forced:1", cardCode: "305161", lines: ["305161:A:1"], ...BEGINNING_OF_ENCOUNTER, instructions: [{ verb: "EngageSeatBy", measure: "highestThreat" }] },
  { id: "305161:forced:2", cardCode: "305161", lines: ["305161:A:2"], ...AFTER_ATTACK, instructions: [EITHER_TOKEN_OR("threat", [{ verb: "RaiseThreat", amount: 4, who: "actor" }])] },
  // 305162 Felberen Scion of Freca. A:1 he engages the player with the most cards in hand. A:2 after he attacks the defending player either places a token or discards their hand.
  { id: "305162:forced:1", cardCode: "305162", lines: ["305162:A:1"], ...BEGINNING_OF_ENCOUNTER, instructions: [{ verb: "EngageSeatBy", measure: "mostCardsInHand" }] },
  { id: "305162:forced:2", cardCode: "305162", lines: ["305162:A:2"], ...AFTER_ATTACK, instructions: [EITHER_TOKEN_OR("discard", [{ verb: "DiscardHand" }])] },
  // 305163 Smeóhbrand Rogue of Orthanc. A:1 he engages the player who controls the fewest characters. A:2 after his first attack each round he makes an additional attack unless the engaged player places a token on Massing at the Isen.
  { id: "305163:forced:1", cardCode: "305163", lines: ["305163:A:1"], ...BEGINNING_OF_ENCOUNTER, instructions: [{ verb: "EngageSeatBy", measure: "fewestCharacters" }] },
  {
    id: "305163:forced:2",
    cardCode: "305163",
    lines: ["305163:A:2"],
    ...AFTER_ATTACK,
    limit: "oncePerRound",
    instructions: [{ verb: "ActAs", who: "sourceEngaged" }, { verb: "Choose", who: "actor", options: [{ id: "attack", instructions: [{ verb: "ImmediateAttack" }] }, { id: "token", requires: ENGAGED, instructions: [PLACE_TOKEN] }] }],
  },
  // 305170 Aldburg Provocateur. A:1 each card the engaged player plays gains Doomed 1 (nothing while he is in the staging area).
  { id: "305170:constant:1", cardCode: "305170", lines: ["305170:A:1"], timing: "constant", condition: ENGAGED, instructions: [{ verb: "GainsDoomed", amount: 1, pick: { type: "card", control: "you" } }] },
  // 305171 Pernicious Plotter. A:1 a token at the end of the round. A:2 (Shadow) the defending player either places a token or returns the attacking enemy to the staging area after the attack.
  { id: "305171:forced:1", cardCode: "305171", lines: ["305171:A:1"], ...END_OF_ROUND, instructions: [PLACE_TOKEN] },
  { id: "305171:shadow:1", cardCode: "305171", lines: ["305171:A:2"], timing: "shadow", instructions: [EITHER_TOKEN_OR("staging", [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }])] },
  // 305172 Sniveling Courtier. A:2 after he makes an undefended attack against you either place a token or raise your threat by 3. A:3 (Refresh Action) the engaged player may spend 2 resources to discard him.
  {
    id: "305172:forced:1",
    cardCode: "305172",
    lines: ["305172:A:2"],
    timing: "forced",
    trigger: "attackUndefended",
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } },
    instructions: [EITHER_TOKEN_OR("threat", [{ verb: "RaiseThreat", amount: 3, who: "actor" }])],
  },
  {
    id: "305172:action:1",
    cardCode: "305172",
    lines: ["305172:A:3"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, ENGAGED, { kind: "resources", min: 2 }] },
    instructions: [{ verb: "SpendResources", amount: 2 }, { verb: "Discard", target: { kind: "self" } }],
  },
  // 305173 Spiteful Hunter. A:1 +1 Attack for each exhausted hero of the defending player, read live while it attacks (nothing outside an attack, the staging area included). A:2 (Shadow) either place a token or the attacking enemy gets +3 Attack.
  { id: "305173:constant:1", cardCode: "305173", lines: ["305173:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: { type: "hero", control: "any", state: "exhausted", defendedBySource: true } }, until: "whileSourceInPlay", target: "self" }] },
  { id: "305173:shadow:1", cardCode: "305173", lines: ["305173:A:2"], timing: "shadow", instructions: [EITHER_TOKEN_OR("attack", [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }])] },
  // 305174 Raven Clan Sharpshooter (A:3 Shadow is the template's). A:1 archery 3 while any player holds 3 or more cards; A:2 it cannot be optionally engaged while any player holds 5 or more.
  { id: "305174:constant:1", cardCode: "305174", lines: ["305174:A:1"], timing: "constant", condition: { kind: "anyHand", min: 3 }, instructions: [{ verb: "ModifyStat", stat: "archery", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  { id: "305174:constant:2", cardCode: "305174", lines: ["305174:A:2"], timing: "constant", condition: { kind: "anyHand", min: 5 }, instructions: [SELF_FLAG("cannotBeOptionallyEngaged")] },
];

const LOCATIONS: readonly Effect[] = [
  // 305156 The Far Bank (Immune is a keyword). A:1 the players cannot travel to it. A:2 every enemy in play, staged or engaged, gets +5 engagement cost. A:3 after a player optionally engages an enemy it makes an immediate attack against them.
  { id: "305156:constant:1", cardCode: "305156", lines: ["305156:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travel" }] },
  { id: "305156:constant:2", cardCode: "305156", lines: ["305156:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: 5, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }] },
  { id: "305156:forced:1", cardCode: "305156", lines: ["305156:A:3"], timing: "forced", trigger: "optionallyEngaged", subject: { type: "enemy", control: "any" }, instructions: [{ verb: "ImmediateAttack", target: "subject" }] },
  // 305164 Írensaga (Immune is a keyword). A:2 +2 quest points for each player; while it is the active location the players cannot play allies. A:3 at the end of the round, with it in the staging area, a token on Massing at the Isen.
  { id: "305164:constant:1", cardCode: IRENSAGA, lines: ["305164:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "305164:constant:2", cardCode: IRENSAGA, lines: ["305164:A:2"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "CannotPlay", pick: { type: "card", cardType: "ally", control: "any" }, anyPlayer: true }] },
  { id: "305164:forced:1", cardCode: IRENSAGA, lines: ["305164:A:3"], ...END_OF_ROUND, condition: IN_STAGING, instructions: [PLACE_TOKEN] },
  // 305169 Deeping-stream. A:1 +3 quest points for each player. A:2 at the end of the round a token on Massing at the Isen, wherever it lies in play.
  { id: "305169:constant:1", cardCode: "305169", lines: ["305169:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 3 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "305169:forced:1", cardCode: "305169", lines: ["305169:A:2"], ...END_OF_ROUND, instructions: [PLACE_TOKEN] },
  // 305175 Orator's Hall. A:1 no travel; player card effects cannot place progress on it. A:2 (Planning Action, any player) exhaust a hero to place progress equal to its printed Willpower; if that explores it, a token comes off Massing at the Isen.
  { id: "305175:constant:1", cardCode: ORATORS_HALL, lines: ["305175:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travel" }, SELF_FLAG("noPlayerProgress")] },
  {
    id: "305175:action:1",
    cardCode: ORATORS_HALL,
    lines: ["305175:A:2"],
    timing: "action",
    anyPlayer: true,
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "canPick", pick: { type: "hero", control: "you", state: "ready", canExhaust: true } }] },
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", state: "ready", canExhaust: true } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "PlaceProgressOn", amount: { stat: "willpower", of: "picked", printed: true }, target: "self" }, { verb: "RemoveDamageFrom", code: "305168", amount: 1, when: { kind: "not", condition: { kind: "less", left: { stat: "progress", of: "self" }, right: { stat: "questPoints", of: "self" } } } }],
  },
  // 305176 Traitor's Redoubt (Immune is a keyword). A:2 (Travel) each player searches the encounter deck and discard pile for a Traitor enemy and puts it into play engaged with them; the deck is shuffled. A:3 Response: when it leaves play as an explored location, a token comes off Massing at the Isen.
  { id: "305176:travel:1", cardCode: "305176", lines: ["305176:A:2"], timing: "travel", instructions: [EACH_PLAYER([{ verb: "SearchMove", trait: "Traitor", type: "enemy", to: "engaged" }]), { verb: "ShuffleEncounterDeck" }] },
  { id: "305176:response:1", cardCode: "305176", lines: ["305176:A:3"], timing: "response", trigger: "locationExplored", subject: "self", condition: TOKEN_ON_MASSING, instructions: [REMOVE_TOKEN] },
  // 305177 Plains of Strife (Vast is a keyword). A:2 Rohan enemies get +1 Threat while it is in the staging area. A:3 +1 Attack while it is the active location. A:4 (Shadow) a Rohan attacker makes an additional attack against you after this one.
  { id: "305177:constant:1", cardCode: "305177", lines: ["305177:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: ROHAN_ENEMY }] },
  { id: "305177:constant:2", cardCode: "305177", lines: ["305177:A:3"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: ROHAN_ENEMY }] },
  { id: "305177:shadow:1", cardCode: "305177", lines: ["305177:A:4"], timing: "shadow", instructions: [{ verb: "ImmediateAttack", afterThis: true, when: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", staging: true, trait: "Rohan" } } }] },
];

const TREACHERIES: readonly Effect[] = [
  // 305157 Bitter Betrayal. The highest cost ally each player controls (the first player breaks a tie) becomes an enemy, all of them together, and each makes an immediate attack against the player who controls it; then all of them leave the game; the card goes to the victory display; nothing cancels it.
  { id: "305157:whenRevealed:1", cardCode: "305157", lines: ["305157:A:1"], timing: "whenRevealed", uncancelable: CANNOT_BE_CANCELED, instructions: [{ verb: "AlliesAttackControllers" }, ADD_TO_VICTORY] },
  // 305158 Coup. Each player in turn either raises their threat by 6 or discards a hero they control; the card goes to the victory display; nothing cancels it.
  {
    id: "305158:whenRevealed:1",
    cardCode: "305158",
    lines: ["305158:A:1"],
    timing: "whenRevealed",
    uncancelable: CANNOT_BE_CANCELED,
    instructions: [
      EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 6, who: "actor" }] }, { id: "discard", requires: { kind: "canPick", pick: { type: "hero", control: "you" } }, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }] }] }]),
      ADD_TO_VICTORY,
    ],
  },
  // 305159 Scattered to the Winds. Each player chooses half the non-objective allies they control (rounded up) and shuffles them into their owner's deck; the card goes to the victory display; nothing cancels it.
  { id: "305159:whenRevealed:1", cardCode: "305159", lines: ["305159:A:1"], timing: "whenRevealed", uncancelable: CANNOT_BE_CANCELED, instructions: [EACH_PLAYER([{ verb: "ShuffleHalfAllies" }]), ADD_TO_VICTORY] },
  // 305178 Cutthroat's Strike (Surge is a keyword). A:2 attached to an enemy it counts as a Condition attachment whose Forced effect gives the enemy +5 Attack for its attack, then discards the card. A:3 it attaches to the enemy in play with the lowest engagement cost that has no copy of it attached.
  { id: "305178:constant:1", cardCode: "305178", lines: ["305178:A:2"], timing: "constant", condition: HOST_IS_ENEMY, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "305178:forced:1",
    cardCode: "305178",
    lines: ["305178:A:2"],
    timing: "forced",
    trigger: "attacks",
    subject: "host",
    condition: HOST_IS_ENEMY,
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 5, until: "endOfAttack", target: "host" }, { verb: "Discard", target: { kind: "self" } }],
  },
  { id: "305178:whenRevealed:1", cardCode: "305178", lines: ["305178:A:3"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: LOWEST_WITHOUT_COPY }, { verb: "AttachSelfToPicked", when: { kind: "canPick", pick: LOWEST_WITHOUT_COPY } }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [...QUEST_RECORDS, ...SIDE_QUEST_RECORDS, ...ENEMIES, ...LOCATIONS, ...TREACHERIES];
export const AUTHORED_REPLACES: readonly string[] = [];
