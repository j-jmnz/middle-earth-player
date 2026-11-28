import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as ATTACK_ON_DOL_GULDUR } from "../standalone-scenarios/attack-on-dol-guldur.ts";
import { copyLine, withCopies } from "../reprint.ts";

// Records for The City of Ulfast (Vengeance of Mordor part 5, no campaign card): City Guard and the stages Searching for Ulchor, Trying to Blend In, Drawing Attention and Ulchor's Trap, the Ulfast and Servants of Sauron cards and the side quest Cat and Mouse. Every line is read from the scan
// ledger (data/printed/vengeance-of-mordor.json); the readings are in docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md (Readings). The resources lie on the main quest, the stage now (`stat: resources, of: questStage`); a stage B puts 1 on itself at the end of the round and takes 5
// engagement cost off City Guard for each. City Guard is considered engaged with each player whose threat is at or above its engagement cost (`engagedByCost`, mordor guard.ts): it attacks each of them in the combat phase and adds no Threat while it is engaged with any player.
// Rules: rr.engaged, rr.resources, rr.cannot, rr.forced, rr.the-word-choose, rr.first-player, rr.attachment-cards, rr.shadow-effects, rr.travel, rr.reveal, rr.the-letter-x, rr.then, faq.enemy-attacks-outside-combat (data/rules/entries.json)
const CITY_GUARD: PickSpec = { type: "enemy", control: "any", staging: true, names: ["City Guard"] };
const CITY_GUARD_PICKED: Instruction = { verb: "Pick", pick: CITY_GUARD };
const GUARD_ABLE: Condition = { kind: "canPick", pick: CITY_GUARD };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
type Each = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"];
type Steps = Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"];
const EACH_PLAYER = (instructions: Steps | Each): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as Each });
// "Place 1 resource on the main quest": the quest card now (the stage), not a card the effect names by code.
const RESOURCE_ON_QUEST: Instruction = { verb: "PlaceResourceTokens", amount: 1, on: "questStage" };
// The resources on the main quest, and "X is 1 more than the number of resources on the main quest" (the printed X of City Guard, Ulfast Sentry, Streets of Ulfast, Patrolling the Streets, We've Been Seen's allies).
const QUEST_RESOURCES = { stat: "resources", of: "questStage" } as const;
const X = { stat: "resources", of: "questStage", plus: 1 } as const;
// "City Guard attacks" outside the combat phase: it stays in the staging area and is dealt a shadow card (faq.enemy-attacks-outside-combat); the attacked seat is the actor.
const GUARD_ATTACKS: Steps = [CITY_GUARD_PICKED, { verb: "AttackFromStaging", when: GUARD_ABLE }];
// "Shuffle the encounter discard pile into the encounter deck and discard cards from the top until an enemy is discarded. Add that enemy to the staging area": the others stay discarded; with no enemy nothing is added.
const FOUND_ENEMY: Condition = { kind: "matches", card: "picked", pick: { type: "enemy", control: "any" }, inPlay: false };
const ADD_ENEMY: Extract<Instruction, { verb: "Repeat" }>["instructions"] = [{ verb: "DiscardUntil", type: "enemy" }, { verb: "MoveEncounterCard", card: "picked", to: "staging", when: FOUND_ENEMY }];
// Stage B: City Guard cannot have more than `cap` damage and gets -5 engagement cost for each resource on the stage; at the end of the round the stage takes 1 resource.
const STAGE_B = (code: string, cap: number): readonly Effect[] => [
  {
    id: `${code}:constant:1`,
    cardCode: code,
    lines: [`${code}:B:1`],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "damageCeiling", amount: cap, until: "whileSourceInPlay", holders: CITY_GUARD },
      { verb: "ModifyStat", stat: "engagementCost", amount: { stat: "resources", of: "self", times: 5 }, subtract: true, until: "whileSourceInPlay", holders: CITY_GUARD },
    ],
  },
  { id: `${code}:forced:2`, cardCode: code, lines: [`${code}:B:2`], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies(
  [
    // 22037 City Guard (Immune to player card effects and Indestructible are keywords). A:2: Threat X. A:3: it cannot leave the staging area and cannot be engaged by the engagement check; it is considered engaged with each player whose threat is equal to or higher than its engagement cost
    // (`engagedByCost`, whose amount is the printed engagement cost, so the modifiers on the stat move the bar), read live; while it is engaged with a player it adds no Threat to the staging area (rr.engaged, as Dagnir).
    { id: "22037:constant:1", cardCode: "22037", lines: ["22037:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: X, until: "whileSourceInPlay", target: "self" }] },
    {
      id: "22037:constant:2",
      cardCode: "22037",
      lines: ["22037:A:3"],
      timing: "constant",
      instructions: [
        { verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "cannotBeEngaged", amount: 1, until: "whileSourceInPlay", target: "self" },
        { verb: "ModifyStat", stat: "engagedByCost", amount: { stat: "engagementCost", of: "self", printed: true }, until: "whileSourceInPlay", target: "self" },
      ],
    },
    { id: "22037:constant:3", cardCode: "22037", lines: ["22037:A:3"], timing: "constant", condition: { kind: "engagedByCostWithEach" }, instructions: [{ verb: "ModifyStat", stat: "noThreatContribution", amount: 1, until: "whileSourceInPlay", target: "self" }] },

    // 22038 Ulfast Sentry. A:1: Attack X (its printed Threat is 2). A:2: after it engages you, you choose: 1 resource on the main quest, or it makes an immediate attack against you (the engaged player chooses, the reading in the scenario file).
    { id: "22038:constant:1", cardCode: "22038", lines: ["22038:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: X, until: "whileSourceInPlay", target: "self" }] },
    {
      id: "22038:forced:1",
      cardCode: "22038",
      lines: ["22038:A:2"],
      timing: "forced",
      trigger: "engaged",
      subject: "self",
      instructions: [{ verb: "Choose", who: "actor", options: [{ id: "resource", instructions: [RESOURCE_ON_QUEST] }, { id: "attack", instructions: [{ verb: "ImmediateAttack" }] }] }],
    },

    // 22039 The King's Elite (Cannot have player card attachments is a keyword). A:2: when it attacks it puts 1 resource on the main quest, as its attack begins. A:3 (Shadow): an additional attack after this one (copied from Servant of Sauron).
    { id: "22039:forced:1", cardCode: "22039", lines: ["22039:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [RESOURCE_ON_QUEST] },
    copyLine("50926:A:3", "22039:A:3"),

    // 22040 Ulchor's Agent. A:1: each player raises his threat by 3. A:2 (Shadow): +1 Attack; if the attack destroys a character each player raises his threat by 1 (once).
    { id: "22040:whenRevealed:1", cardCode: "22040", lines: ["22040:A:1"], timing: "whenRevealed", instructions: [{ verb: "RaiseThreat", amount: 3, who: "eachSeat" }] },
    {
      id: "22040:shadow:1",
      cardCode: "22040",
      lines: ["22040:A:2"],
      timing: "shadow",
      instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat", when: { kind: "x", min: 1 } }] }],
    },

    // 22041 The King's Lawn. A:1: while it is in the staging area each player raises his threat by 1 additional point during the refresh phase (the records of 51349:A:1). A:2 Travel: 1 resource on the main quest.
    { id: "22041:forced:1", cardCode: "22041", lines: ["22041:A:1"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, IN_STAGING] }, instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },
    { id: "22041:travel:1", cardCode: "22041", lines: ["22041:A:2"], timing: "travel", instructions: [RESOURCE_ON_QUEST] },

    // 22042 Guarded Archway. A:1: while it is in the staging area a player engaged with City Guard cannot reduce his threat by any effect (`engagedThreatLock`, mordor guard.ts). A:2 Travel: City Guard attacks the first player from the staging area, dealt a shadow card.
    { id: "22042:constant:1", cardCode: "22042", lines: ["22042:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "engagedThreatLock", amount: 1, until: "whileSourceInPlay", target: "table" }] },
    { id: "22042:travel:1", cardCode: "22042", lines: ["22042:A:2"], timing: "travel", instructions: [CITY_GUARD_PICKED, { verb: "AttackFromStaging", who: "firstPlayer", when: GUARD_ABLE }] },

    // 22043 Crowded Market. A:1: while it is the active location City Guard gets +20 engagement cost. A:2 Travel: the discard pile is shuffled into the deck, cards are discarded until an enemy is discarded, and that enemy is added to the staging area (not revealed).
    { id: "22043:constant:1", cardCode: "22043", lines: ["22043:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: 20, until: "whileSourceInPlay", holders: CITY_GUARD }] },
    { id: "22043:travel:1", cardCode: "22043", lines: ["22043:A:2"], timing: "travel", instructions: [{ verb: "ShuffleEncounterDiscard" }, ...ADD_ENEMY] },

    // 22044 Streets of Ulfast. A:1: Threat X (copied). A:2 Travel: each player raises his threat by X, read when the Travel resolves (rr.the-letter-x).
    copyLine("22037:A:2", "22044:A:1"),
    { id: "22044:travel:1", cardCode: "22044", lines: ["22044:A:2"], timing: "travel", instructions: [{ verb: "RaiseThreat", amount: X, who: "eachSeat" }] },

    // 22045 Extra Vigil. A:1: it attaches to City Guard (with City Guard not in play it is discarded) as a Condition attachment that gives the host -10 engagement cost; after a player's attack damages the host, that player may raise his threat by 1 to discard it.
    // A:2 (Shadow): when the attacker is City Guard the shadow card attaches to it and is not discarded after the attack; for another attacker nothing happens.
    { id: "22045:whenRevealed:1", cardCode: "22045", lines: ["22045:A:1"], timing: "whenRevealed", instructions: [CITY_GUARD_PICKED, { verb: "AttachSelfToPicked", unlimited: true, when: GUARD_ABLE }] },
    { id: "22045:constant:1", cardCode: "22045", lines: ["22045:A:1"], timing: "constant", condition: { kind: "matches", card: "host", pick: { type: "enemy", control: "any", staging: true } }, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
    { id: "22045:constant:2", cardCode: "22045", lines: ["22045:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -10, until: "whileSourceInPlay", target: "host" }] },
    {
      id: "22045:response:1",
      cardCode: "22045",
      lines: ["22045:A:1"],
      timing: "response",
      trigger: "enemyDamagedByAttack",
      subject: "host",
      answeredBy: "eventSeat",
      cost: { kind: "raiseThreat", amount: 1 },
      instructions: [{ verb: "Discard", target: { kind: "self" } }],
    },
    { id: "22045:shadow:1", cardCode: "22045", lines: ["22045:A:2"], timing: "shadow", instructions: [{ verb: "AttachShadowToAttacker", title: "City Guard" }] },

    // 22046 We've Been Seen. A:1: each player, the first player first, chooses: City Guard attacks him, or he raises his threat by 1 more than the allies he controls. A:2 (Shadow): +1 Attack; the excess damage of the attack is assigned among the characters the defending player controls.
    {
      id: "22046:whenRevealed:1",
      cardCode: "22046",
      lines: ["22046:A:1"],
      timing: "whenRevealed",
      instructions: [
        EACH_PLAYER([
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "attack", requires: GUARD_ABLE, instructions: GUARD_ATTACKS },
              { id: "threat", instructions: [{ verb: "RaiseThreat", amount: { count: { type: "ally", control: "you" }, plus: 1 }, who: "actor" }] },
            ],
          },
        ]),
      ],
    },
    {
      id: "22046:shadow:1",
      cardCode: "22046",
      lines: ["22046:A:2"],
      timing: "shadow",
      instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "ModifyStat", stat: "excessToDamage", amount: 1, until: "endOfAttack", target: "attacker" }],
    },

    // 22047 Patrolling the Streets. A:1: 1 resource goes on the main quest; then the first player chooses once for all players: no progress on the main quest this phase (the current quest is the main quest), or each player raises his threat by X, read after the new resource.
    // A:2 (Shadow): +1 Attack for each resource on the main quest.
    {
      id: "22047:whenRevealed:1",
      cardCode: "22047",
      lines: ["22047:A:1"],
      timing: "whenRevealed",
      instructions: [
        RESOURCE_ON_QUEST,
        {
          verb: "Choose",
          who: "firstPlayer",
          options: [
            { id: "noProgress", requires: { kind: "thenResolves" }, instructions: [{ verb: "ModifyStat", stat: "noMainQuestProgress", amount: 1, until: "endOfPhase", target: "table" }] },
            { id: "threat", requires: { kind: "thenResolves" }, instructions: [{ verb: "RaiseThreat", amount: X, who: "eachSeat" }] },
          ],
        },
      ],
    },
    { id: "22047:shadow:1", cardCode: "22047", lines: ["22047:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: QUEST_RESOURCES, until: "endOfAttack", target: "attacker" }] },

    // 22048 Cat and Mouse (encounter side quest). A:1: each enemy in the staging area, City Guard too, gets -10 engagement cost. A:2: after it is defeated each player may discard a non-unique enemy engaged with him (City Guard is only considered engaged and is not chosen).
    { id: "22048:constant:1", cardCode: "22048", lines: ["22048:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -10, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", stagingOnly: true } }] },
    {
      id: "22048:response:1",
      cardCode: "22048",
      lines: ["22048:A:2"],
      timing: "response",
      trigger: "questDefeated",
      subject: "self",
      condition: { kind: "canPick", pick: { type: "enemy", control: "any", nonUnique: true } },
      instructions: [EACH_PLAYER([{ verb: "Each", pick: { type: "enemy", control: "you", nonUnique: true }, upTo: 1, instructions: [{ verb: "Discard", target: { kind: "picked" } }] }])],
    },

    // 22050 Searching for Ulchor (stage 1, 5 quest points). A:1 Setup: City Guard is in the staging area (the piles); each player, the first player first, searches the encounter deck for a different location and adds it to the staging area unrevealed (the pile holds one copy of each); the
    // deck is shuffled. B:1: City Guard cannot have more than 5 damage and gets -5 engagement cost for each resource here. B:2: at the end of the round 1 resource goes here.
    { id: "22050:setup:1", cardCode: "22050", lines: ["22050:A:1"], timing: "setup", instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "location", to: "staging", different: true, deckOnly: true }]), { verb: "ShuffleEncounterDeck" }] },
    ...STAGE_B("22050", 5),

    // 22051 Trying to Blend In (stage 2, 10). A:1: each player chooses: raise his threat by 5, or reveal an encounter card (a full reveal). B:1 and B:2 as stage 1B with 10 damage.
    {
      id: "22051:whenRevealed:1",
      cardCode: "22051",
      lines: ["22051:A:1"],
      timing: "whenRevealed",
      instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] }, { id: "reveal", instructions: [{ verb: "RevealEncounter", who: "actor" }] }] }])],
    },
    ...STAGE_B("22051", 10),

    // 22052 Drawing Attention (stage 3, 15). A:1: each player chooses: raise his threat by 5, or City Guard makes an immediate attack against him (an engaged attack with a shadow card). B:1 and B:2 as stage 1B with 15 damage.
    {
      id: "22052:whenRevealed:1",
      cardCode: "22052",
      lines: ["22052:A:1"],
      timing: "whenRevealed",
      instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] }, { id: "attack", requires: GUARD_ABLE, instructions: GUARD_ATTACKS }] }])],
    },
    ...STAGE_B("22052", 15),

    // 22053 Ulchor's Trap (stage 4, 20). A:1: the discard pile is shuffled into the deck, cards are discarded until X enemies (the players) are discarded, and each is added to the staging area. B:1 and B:2 as stage 1B with 20 damage. B:3: the stage cannot be defeated while City Guard has
    // hit points remaining (it advances once the damage reaches them: advanceFreed) and the players win when it is defeated, as the last stage.
    { id: "22053:whenRevealed:1", cardCode: "22053", lines: ["22053:A:1"], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "Repeat", times: { players: true }, instructions: ADD_ENEMY }] },
    ...STAGE_B("22053", 20),
    {
      id: "22053:constant:2",
      cardCode: "22053",
      lines: ["22053:B:3"],
      timing: "constant",
      condition: { kind: "less", left: { stat: "damage", ofNamed: "City Guard" }, right: { stat: "hitPoints", ofNamed: "City Guard" } },
      instructions: [{ verb: "Restrict", what: "advance" }],
    },
  ],
  { pool: ATTACK_ON_DOL_GULDUR },
);

export const AUTHORED_REPLACES: readonly string[] = [];
