import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as RUINS } from "../standalone-scenarios/the-ruins-of-belegost.ts";
import { copyLine, withCopies } from "../reprint.ts";

// Records for Ambush at Erelas (Children of Eorl, fan-made, no campaign card). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json). The Looter enemies and their loot piles are the eorl family's
// (src/rules/families/eorl); the Looter keyword and the Immune, Doomed and Surge keywords are read from the printed keywords, and the Setup piles from the scenario data. The readings of each line are in
// docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md.
// Rules: alep.loot-piles, alep.looter-x, rr.travel, rr.first-player, rr.surge, rr.damage, rr.forced, rr.attachment-cards, rr.limits (data/rules/entries.json).
const RINGLEADER = "300047";
const GOODS = "300048";
const STAGE_1 = "300086";

const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });

// An ally the player controls (Cold from the Mountains), a character he controls (its Shadow line), a ready hero any player controls without a copy of Tired and Hungry.
const ALLY_YOU: PickSpec = { type: "ally", control: "you" };
const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };
const HERO_FOR_HUNGER: PickSpec = { type: "hero", control: "any", state: "ready", who: "firstPlayer", hasAttachment: { names: ["Tired and Hungry"], none: true } };
const MORE_THAN = (min: number): Condition => ({ kind: "count", pick: ALLY_YOU, min });

// An enemy in play (staging or engaged), the enemy with the highest engagement cost among those, an engaged enemy (any player's), the card of a loot pile.
const ENEMY_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true };
const HIGHEST_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, highestEngagementCost: true, who: "firstPlayer" };
const HIGHEST_ENGAGED: PickSpec = { type: "enemy", control: "any", highestEngagementCost: true, who: "firstPlayer" };
const ENGAGED_ENEMY: PickSpec = { type: "enemy", control: "any", who: "firstPlayer" };
const IN_ANY_PILE: PickSpec = { type: "card", control: "any", lootPile: "any" };
const IN_ITS_PILE: PickSpec = { type: "card", control: "any", lootPile: "subject", who: "firstPlayer" };
const IN_MY_PILE: PickSpec = { type: "card", control: "any", lootPile: "self" };
const ATTACHMENT_IN_SUBJECT_PILE: PickSpec = { type: "card", cardType: "attachment", control: "any", lootPile: "subject" };

const NO_PICK = (pick: PickSpec): Condition => ({ kind: "not", condition: { kind: "canPick", pick } });
const CAN_PICK = (pick: PickSpec): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick });
const PICKED_OUT_OF_PLAY = (type: "location" | "enemy"): Extract<Condition, { kind: "matches" }> => ({ kind: "matches", card: "picked", pick: { type, control: "any" }, inPlay: false });

// "Forced: After <this location> leaves play as an explored location, discard cards from the encounter deck until a <type> is discarded. Add that <type> to the staging area."
const FROM_DISCARD_TO_STAGING = (type: "location" | "enemy"): Instruction[] => [
  { verb: "DiscardUntil", type, reshuffle: true },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY(type) },
];

// "While attached to an enemy" (Looted Weapons): the host is an enemy.
const HOST_IS_ENEMY: Condition = { kind: "matches", card: "host", pick: { type: "enemy", control: "any" } };

const SUBJECT_ENEMY: PickSpec = { type: "enemy", control: "any" };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };

// "Forced: After an ally is damaged or destroyed by Grasping Slaver's attack, add that ally to Grasping Slaver's loot pile."
const ALLY_HIT_BY_SLAVER = { subject: { type: "ally", control: "any" } as PickSpec, condition: { kind: "matches", card: "attacker", pick: THIS_ENEMY } as Condition };

const REGULAR: readonly (Effect | ReturnType<typeof copyLine>)[] = [
  // 300027 Cold from the Mountains. A:1: each player (first player first) discards an ally when he controls more than 2, and a second one when he controlled more than 5 (he still holds 5 or more after the first). Shadow: the defending
  // player exhausts a character he controls (a character that is already exhausted is a legal choice).
  {
    id: "300027:whenRevealed:1",
    cardCode: "300027",
    lines: ["300027:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        { verb: "Pick", pick: ALLY_YOU, when: MORE_THAN(3) },
        { verb: "Discard", target: { kind: "picked" }, when: MORE_THAN(3) },
        { verb: "Pick", pick: ALLY_YOU, when: MORE_THAN(5) },
        { verb: "Discard", target: { kind: "picked" }, when: MORE_THAN(5) },
      ]),
    ],
  },
  { id: "300027:shadow:1", cardCode: "300027", lines: ["300027:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: CHARACTER_YOU }, { verb: "Exhaust", target: { kind: "picked" } }] },

  // 300028 Exhausting Winds. A:1: every character with more than 1 hit point left takes 1 damage, every other character is exhausted. Shadow: after the attack the defender takes damage equal to its hit points left, less 1.
  { id: "300028:whenRevealed:1", cardCode: "300028", lines: ["300028:A:1"], timing: "whenRevealed", instructions: [{ verb: "DamageOrExhaustEach", amount: 1 }] },
  {
    id: "300028:shadow:1",
    cardCode: "300028",
    lines: ["300028:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", when: { kind: "undefended", is: false }, instructions: [{ verb: "DamageCard", target: "other", amount: { stat: "hitPoints", of: "other", remaining: true, plus: -1 } }] }],
  },

  // 300029 Tired and Hungry. On a hero it counts as a Condition attachment with a Forced effect: after a location is explored, the attached hero exhausts. When Revealed: the first player attaches it to a ready hero without a copy.
  { id: "300029:constant:1", cardCode: "300029", lines: ["300029:A:1"], timing: "constant", condition: { kind: "attachedToHero", code: "300029", is: true }, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "300029:forced:1",
    cardCode: "300029",
    lines: ["300029:A:1"],
    timing: "forced",
    trigger: "locationExplored",
    subject: { type: "location", control: "any" },
    condition: { kind: "attachedToHero", code: "300029", is: true },
    instructions: [{ verb: "Exhaust", target: { kind: "ref", ref: "host" } }],
  },
  {
    id: "300029:whenRevealed:1",
    cardCode: "300029",
    lines: ["300029:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: HERO_FOR_HUNGER },
      { verb: "AttachSelfToPicked", when: CAN_PICK(HERO_FOR_HUNGER) },
      { verb: "GainSurge", when: NO_PICK(HERO_FOR_HUNGER) },
    ],
  },

  // 300030 Exposed to the Elements. At the end of the staging step the cards of the encounter deck are discarded until a treachery is discarded, and it is revealed.
  {
    id: "300030:forced:1",
    cardCode: "300030",
    lines: ["300030:A:1"],
    timing: "forced",
    trigger: "stagingStepEnds",
    instructions: [{ verb: "DiscardUntil", type: "treachery", reshuffle: true }, { verb: "ResolveWhenRevealed", reveal: true, when: { kind: "matches", card: "picked", pick: { type: "treachery", control: "any" }, inPlay: false } }],
  },

  // 300031 Old Farmhouse and 300032 Abandoned Mill. After the location leaves play explored, the encounter deck is discarded from until a location (an enemy) is discarded, and it is added to the staging area (not revealed).
  { id: "300031:forced:1", cardCode: "300031", lines: ["300031:A:1"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: FROM_DISCARD_TO_STAGING("location") },
  { id: "300032:forced:1", cardCode: "300032", lines: ["300032:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: FROM_DISCARD_TO_STAGING("enemy") },

  // 300047 Brigand Ringleader. A:1: it takes at most 5 damage a round (Looter 3 and Immune to player card effects are its printed keywords). A:2: at the end of the round the player it is engaged with adds the top card of his deck to its pile,
  // then heals 1 damage from it for each different cost in the pile.
  { id: "300047:constant:1", cardCode: RINGLEADER, lines: ["300047:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: 5, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300047:forced:1",
    cardCode: RINGLEADER,
    lines: ["300047:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "engaged", instructions: [{ verb: "AddToLootPile", from: "deckTop" }, { verb: "Heal", target: "self", amount: { loot: { of: "self", measure: "distinctCosts" } } }] }],
  },

  // 300048 Plundered Goods. A:1: +1 total Threat in the staging area for each card in its pile. A:2: when an enemy leaves play the first player adds one card of its pile to this pile, and one to the hand of its owner; the rest is discarded.
  // Each enemy announces that it leaves play (leavingAnnounced), so the Forced effect hears it.
  { id: "300048:constant:1", cardCode: GOODS, lines: ["300048:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "moreStagingThreat", amount: { loot: { of: "self", measure: "count", staging: true } }, until: "whileSourceInPlay", target: "table" }] },
  { id: "300048:constant:2", cardCode: GOODS, lines: ["300048:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "leavingAnnounced", amount: 1, until: "whileSourceInPlay", holders: ENEMY_IN_PLAY }] },
  {
    id: "300048:forced:1",
    cardCode: GOODS,
    lines: ["300048:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: SUBJECT_ENEMY,
    instructions: [
      { verb: "Pick", pick: IN_ITS_PILE },
      { verb: "AddToLootPile", from: "picked", to: "self", when: CAN_PICK(IN_ITS_PILE) },
      { verb: "Pick", pick: IN_ITS_PILE },
      { verb: "MoveLoot", to: "hand", which: "picked", when: CAN_PICK(IN_ITS_PILE) },
      { verb: "MoveLoot", to: "discard", which: "pile", of: "subject" },
    ],
  },

  // 300049 Pillaging Swordsman. +X Attack, X the highest printed cost in its pile. Shadow: the top 2 cards of the defending player's deck go to the attacking enemy's pile.
  { id: "300049:constant:1", cardCode: "300049", lines: ["300049:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { loot: { of: "self", measure: "highestCost" } }, until: "whileSourceInPlay", target: "self" }] },
  { id: "300049:shadow:1", cardCode: "300049", lines: ["300049:A:3"], timing: "shadow", instructions: [{ verb: "AddToLootPile", from: "deckTop", to: "attacker", amount: 2 }] },

  // 300050 Grasping Slaver. A:2: an ally damaged or destroyed by its attack goes to its pile. A:3: after it attacks, the defending player divides X damage among characters he controls, X the allies in the pile.
  { id: "300050:forced:1", cardCode: "300050", lines: ["300050:A:2"], timing: "forced", trigger: "damagedByAttack", ...ALLY_HIT_BY_SLAVER, instructions: [{ verb: "AddToLootPile", from: "subject" }] },
  { id: "300050:forced:2", cardCode: "300050", lines: ["300050:A:2"], timing: "forced", trigger: "characterDestroyedByAttack", subject: ALLY_HIT_BY_SLAVER.subject, condition: { kind: "matches", card: "other", pick: THIS_ENEMY }, instructions: [{ verb: "AddToLootPile", from: "subject" }] },
  {
    id: "300050:forced:3",
    cardCode: "300050",
    lines: ["300050:A:3"],
    timing: "forced",
    trigger: "attackResolved",
    subject: "self",
    instructions: [{ verb: "AssignDamage", amount: { loot: { of: "self", measure: "count", type: "ally" } }, pick: CHARACTER_YOU }],
  },

  // 300051 Vengeful Bowman. Archery X, X the number of different player card types in its pile (Looter 2 is its printed keyword). Shadow: if the attack deals damage, the top card of the defending player's deck goes to the attacker's pile.
  { id: "300051:constant:1", cardCode: "300051", lines: ["300051:A:1", "300051:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archeryBonus", amount: { loot: { of: "self", measure: "distinctTypes" } }, until: "whileSourceInPlay", target: "self" }] },
  { id: "300051:shadow:1", cardCode: "300051", lines: ["300051:A:3"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "AddToLootPile", from: "deckTop", to: "self", when: { kind: "dealt" } }] }] },

  // 300052 Sneaky Thief. When it would take damage while it holds cards, the damage is cancelled and the pile is discarded to the owners instead.
  {
    id: "300052:forced:1",
    cardCode: "300052",
    lines: ["300052:A:2"],
    timing: "forced",
    trigger: "damageDealt",
    subject: "self",
    instructions: [{ verb: "CancelDamage", all: true, when: CAN_PICK(IN_MY_PILE) }, { verb: "MoveLoot", to: "discard", which: "pile", of: "self" }],
  },

  // 300053 Erelas Gates. Travel: each player chooses an enemy and adds the top card of his deck to its pile (a cost: with no enemy to choose the players cannot travel). Shadow: the defending player raises his threat by 1 for each card in the attacker's pile.
  {
    id: "300053:travel:1",
    cardCode: "300053",
    lines: ["300053:A:1"],
    timing: "travel",
    instructions: [EACH_PLAYER([{ verb: "Pick", pick: ENEMY_IN_PLAY }, { verb: "AddToLootPile", from: "deckTop", to: "picked" }])],
  },
  { id: "300053:shadow:1", cardCode: "300053", lines: ["300053:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: { loot: { of: "attacker", measure: "count" } }, who: "actor" }] },

  // 300054 Erelas Marshes. Travel: the encounter discard pile is shuffled into the deck, cards are discarded until an enemy is, and it is put into play engaged with the first player. Shadow: the attacker gets +X Attack, X the different spheres in its pile.
  {
    id: "300054:travel:1",
    cardCode: "300054",
    lines: ["300054:A:1"],
    timing: "travel",
    instructions: [
      { verb: "ShuffleEncounterDiscard" },
      { verb: "DiscardUntil", type: "enemy", reshuffle: true },
      EACH_PLAYER([{ verb: "MoveEncounterCard", card: "picked", to: "engaged", when: { kind: "all", conditions: [PICKED_OUT_OF_PLAY("enemy"), { kind: "firstPlayer" }] } }]),
    ],
  },
  { id: "300054:shadow:1", cardCode: "300054", lines: ["300054:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { loot: { of: "attacker", measure: "distinctSpheres" } }, until: "endOfAttack", target: "attacker" }] },

  // 300055 Erelas Stables. Travel: the first player returns an engaged enemy to the staging area (a cost). Shadow: a non-unique attacker returns to the staging area after the attack.
  { id: "300055:travel:1", cardCode: "300055", lines: ["300055:A:1"], timing: "travel", instructions: [{ verb: "Pick", pick: ENGAGED_ENEMY }, { verb: "ReturnToStaging", target: { kind: "picked" } }] },
  {
    id: "300055:shadow:1",
    cardCode: "300055",
    lines: ["300055:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", when: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", nonUnique: true } }, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }],
  },

  // 300056 Chaos in the Hills. When Revealed: the engaged enemy with the highest engagement cost returns to the staging area; with none returned the card gains surge. Shadow: as Orc of Ered Luin's.
  {
    id: "300056:whenRevealed:1",
    cardCode: "300056",
    lines: ["300056:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: HIGHEST_ENGAGED }, { verb: "ReturnToStaging", target: { kind: "picked" }, when: CAN_PICK(HIGHEST_ENGAGED) }, { verb: "GainSurge", when: NO_PICK(HIGHEST_ENGAGED) }],
  },
  copyLine("50619:A:2", "300056:A:2"),

  // 300057 Looted Weapons. On an enemy it counts as a Condition attachment: +1 Threat and +1 Attack for each attachment in the enemy's pile. When Revealed: it attaches to the enemy in play with the highest engagement cost (the first player
  // breaks a tie), then each player adds an Item attachment he controls to that enemy's pile, if able; with no enemy it gains surge.
  { id: "300057:constant:1", cardCode: "300057", lines: ["300057:A:1"], timing: "constant", condition: HOST_IS_ENEMY, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "300057:constant:2",
    cardCode: "300057",
    lines: ["300057:A:1"],
    timing: "constant",
    condition: HOST_IS_ENEMY,
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: { loot: { of: "host", measure: "count", type: "attachment" } }, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat: "attack", amount: { loot: { of: "host", measure: "count", type: "attachment" } }, until: "whileSourceInPlay", target: "host" },
    ],
  },
  {
    id: "300057:whenRevealed:1",
    cardCode: "300057",
    lines: ["300057:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: HIGHEST_IN_PLAY },
      { verb: "AttachSelfToPicked", unlimited: true, when: CAN_PICK(HIGHEST_IN_PLAY) },
      EACH_PLAYER([
        { verb: "Pick", pick: { type: "attachment", control: "you", trait: "Item" }, when: CAN_PICK(HIGHEST_IN_PLAY) },
        { verb: "AddToLootPile", from: "picked", to: "host", when: { kind: "canPick", pick: { type: "attachment", control: "you", trait: "Item" } } },
      ]),
      { verb: "GainSurge", when: NO_PICK(HIGHEST_IN_PLAY) },
    ],
  },

  // 300058 Stockpile Barricade. A:2: each enemy gets +1 Defense for each attachment in its own pile. A:3: after Looter resolves on an enemy with no attachment in its pile, it makes an immediate attack against the engaged player.
  {
    id: "300058:constant:1",
    cardCode: "300058",
    lines: ["300058:A:2"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: ENEMY_IN_PLAY, eachAttached: { type: "card", control: "any", lootPile: "any", cardType: "attachment" } }],
  },
  {
    id: "300058:forced:1",
    cardCode: "300058",
    lines: ["300058:A:3"],
    timing: "forced",
    trigger: "lootResolved",
    subject: SUBJECT_ENEMY,
    condition: NO_PICK(ATTACHMENT_IN_SUBJECT_PILE),
    instructions: [{ verb: "ImmediateAttack", target: "subject" }],
  },

  // 300086 Ambush at Erelas, stage 1. Setup: Brigand Ringleader is set aside and Plundered Goods is added to the staging area (the scenario's setup piles); each player searches for a different enemy, which goes to the staging area (no engagement, so no
  // Looter); the encounter deck is shuffled. B:1: each enemy destroyed puts a resource token on the stage. B:2: the stage's Encounter Action discards a loot pile card. B:3: the players cannot advance with fewer than 1 + 2 per player tokens;
  // the stage has no quest points, so it advances as soon as nothing holds it.
  { id: "300086:setup:1", cardCode: STAGE_1, lines: ["300086:A:1"], timing: "setup", instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "staging", different: true }]), { verb: "ShuffleEncounterDeck" }] },
  { id: "300086:forced:1", cardCode: STAGE_1, lines: ["300086:B:1"], timing: "forced", trigger: "enemyDestroyed", subject: SUBJECT_ENEMY, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },
  {
    id: "300086:action:1",
    cardCode: STAGE_1,
    lines: ["300086:B:2"],
    timing: "action",
    anyPlayer: true,
    limit: "oncePerRoundEachPlayer",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, { kind: "stageProgress", min: 5 }, CAN_PICK(IN_ANY_PILE)] },
    instructions: [{ verb: "RemoveProgressFromQuest", amount: 5 }, { verb: "Pick", pick: IN_ANY_PILE }, { verb: "MoveLoot", to: "discard", which: "picked" }],
  },
  { id: "300086:constant:1", cardCode: STAGE_1, lines: ["300086:B:3"], timing: "constant", condition: { kind: "not", condition: { kind: "tokens", code: STAGE_1, min: 2, perPlayer: true, plus: 1 } }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "300086:constant:2", cardCode: STAGE_1, lines: ["300086:B:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "advancesWhenFreed", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 300087 Ambush at Erelas, stage 2. When Revealed: the phase ends, the Ringleader enters the staging area, each player not engaged with an enemy searches the encounter deck and discard pile for an enemy and engages it (Looter resolves),
  // and the deck is shuffled. B:1: an enemy that enters the staging area makes engagement checks at once (side B's text is not in force while side A's When Revealed resolves, so the Ringleader and the enemies it puts into play make none). B:2: the stage's Planning Action, four times a round, lets the owner of a pile card discard it or play it for no cost. B:3: the Ringleader's defeat wins the game.
  {
    id: "300087:whenRevealed:1",
    cardCode: "300087",
    lines: ["300087:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "EndPhase" },
      { verb: "StageSetAside", code: RINGLEADER },
      EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "engaged", when: NO_PICK({ type: "enemy", control: "any", engaged: "you" }) }]),
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  { id: "300087:forced:1", cardCode: "300087", lines: ["300087:B:1"], timing: "forced", trigger: "addedToStaging", subject: SUBJECT_ENEMY, condition: { kind: "not", condition: { kind: "revealing" } }, instructions: [{ verb: "CheckSubjectEngagement" }] },
  {
    id: "300087:action:1",
    cardCode: "300087",
    lines: ["300087:B:2"],
    timing: "action",
    anyPlayer: true,
    limit: "fourPerRound",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "stageProgress", min: 5 }, CAN_PICK(IN_ANY_PILE)] },
    instructions: [{ verb: "RemoveProgressFromQuest", amount: 5 }, { verb: "Pick", pick: IN_ANY_PILE }, { verb: "PlayFromLoot" }],
  },
  { id: "300087:triggered:1", cardCode: "300087", lines: ["300087:B:3"], timing: "triggered", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", names: ["Brigand Ringleader"] }, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(REGULAR, { pool: RUINS });

export const AUTHORED_REPLACES: readonly string[] = [];
