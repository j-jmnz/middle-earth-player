import type { Effect } from "../../../catalog/boundary.ts";

import { copyLine } from "../reprint.ts";
import { HOST_IS_HERO, FACEDOWN_SHADOW, THRUK, EACH_PLAYER, NO_PICK, CAN_PICK, PHASE, PICKED_OUT_OF_PLAY, MOUNT_OBJECTIVE, MOUNTS_HELD, MOUNTS_YOU, MOUNTS_LOOSE, HELD_COUNT, ENEMY_IN_PLAY, IS_GUARD_SELF, MOUNT_ACTION, GUARD_OF_SOURCE, FROM_DISCARD_TO_STAGING } from "./the-horse-lords-ire-kit.ts";

// The Mount objectives (a Restricted objective a hero holds counts as an attachment, for Overburdened's counts: the `constant:3` records) and the cards that act on them (300071 to 300084 of The Horse Lord's Ire, the-horse-lords-ire.ts). Rules: alep.faq-300071, wor.guarded-x, emce.guarded-x, rr.guarded, rr.restricted, rr.surge, rr.forced, rr.first-player (data/rules/entries.json).
export const MOUNT_CARDS: readonly (Effect | ReturnType<typeof copyLine>)[] = [
  // 300071 Stolen Steeds. A:1: a Mount objective is never discarded and never leaves play (returnsToStagingArea), is announced when claimed, and the settle sweep claims each Mount that lies loose in the staging area (claimsMounts,
  // eorl/mount-claim.ts; alep.faq-300071). A:2 (alep.errata.300071): at the end of the round 1 progress goes to the main quest for each Mount the players control, bypassing the active location, and each player raises his threat by 1 for each Mount in play that the players do not control.
  {
    id: "300071:constant:1",
    cardCode: "300071",
    lines: ["300071:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "claimsMounts", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "returnsToStagingArea", amount: 1, until: "whileSourceInPlay", holders: MOUNT_OBJECTIVE },
      { verb: "ModifyStat", stat: "announcesClaim", amount: 1, until: "whileSourceInPlay", holders: MOUNT_OBJECTIVE },
    ],
  },
  {
    id: "300071:forced:1",
    cardCode: "300071",
    lines: ["300071:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "AddStageProgress", amount: HELD_COUNT, when: { kind: "count", pick: MOUNTS_HELD, min: 1 } },
      { verb: "RaiseThreat", amount: { count: MOUNTS_LOOSE }, who: "eachSeat", when: { kind: "count", pick: MOUNTS_LOOSE, min: 1 } },
    ],
  },

  // 300072 Flinthoof (Guarded (enemy), Restricted). A:2: the enemy guarding it gets +1 Attack. A:4: Combat Action, exhaust it to deal 1 damage to an enemy in play.
  { id: "300072:constant:1", cardCode: "300072", lines: ["300072:A:3"], timing: "constant", condition: HOST_IS_HERO, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "300072:constant:3", cardCode: "300072", lines: ["300072:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment" }] },
  { id: "300072:whenRevealed:1", cardCode: "300072", lines: ["300072:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["enemy"] }] },
  { id: "300072:constant:2", cardCode: "300072", lines: ["300072:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("enemy") }] },
  {
    id: "300072:action:1",
    cardCode: "300072",
    lines: ["300072:A:4"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "all", conditions: [PHASE("Combat"), { kind: "controlledByPlayers" }, CAN_PICK(ENEMY_IN_PLAY)] },
    instructions: [{ verb: "Pick", pick: ENEMY_IN_PLAY }, { verb: "DamageCard", amount: 1, target: "picked" }],
  },

  // 300073 Brightmane (Guarded (location), Restricted). A:2: the location or enemy guarding it gets +1 Threat. A:4: Quest Action, exhaust it to look at the top card of the encounter deck; a location may be discarded.
  { id: "300073:constant:1", cardCode: "300073", lines: ["300073:A:3"], timing: "constant", condition: HOST_IS_HERO, instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "300073:constant:3", cardCode: "300073", lines: ["300073:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment" }] },
  { id: "300073:whenRevealed:1", cardCode: "300073", lines: ["300073:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["location"] }] },
  {
    id: "300073:constant:2",
    cardCode: "300073",
    lines: ["300073:A:2"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("location") },
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("enemy") },
    ],
  },
  {
    id: "300073:action:1",
    cardCode: "300073",
    lines: ["300073:A:4"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: MOUNT_ACTION("Quest"),
    instructions: [
      { verb: "LookAtTop" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "encounterTop", cardType: "location" }, instructions: [{ verb: "MoveEncounterCard", card: "deckTop", to: "discard" }] },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },

  // 300074 Felaróf (Guarded (enemy), Restricted). A:2: when the enemy guarding it attacks it is dealt 2 additional shadow cards. A:3: Combat Action, exhaust it to discard a facedown shadow card from play.
  { id: "300074:constant:3", cardCode: "300074", lines: ["300074:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment" }] },
  { id: "300074:whenRevealed:1", cardCode: "300074", lines: ["300074:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["enemy"] }] },
  {
    id: "300074:forced:1",
    cardCode: "300074",
    lines: ["300074:A:2"],
    timing: "forced",
    trigger: "attacks",
    subject: { type: "enemy", control: "any", staging: true, guardsNamed: "Felaróf" },
    instructions: [{ verb: "DealShadowTo", target: "subject", times: 2, inPlay: true }],
  },
  {
    id: "300074:action:1",
    cardCode: "300074",
    lines: ["300074:A:3"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "all", conditions: [PHASE("Combat"), { kind: "controlledByPlayers" }, CAN_PICK(FACEDOWN_SHADOW)] },
    instructions: [{ verb: "Pick", pick: FACEDOWN_SHADOW }, { verb: "DiscardShadow" }],
  },

  // 300075 Thruk. A:1: Thruk engages the first player while he is in the staging area and guards no objective (immune to player card effects is printed). A:2: at the beginning of the combat phase, if he guards no objective, he makes an immediate
  // attack against the engaged player.
  {
    id: "300075:constant:1",
    cardCode: THRUK,
    lines: ["300075:A:1"],
    timing: "constant",
    condition: NO_PICK(IS_GUARD_SELF),
    instructions: [{ verb: "ModifyStat", stat: "engagesFirstPlayer", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "300075:forced:1",
    cardCode: THRUK,
    lines: ["300075:A:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [PHASE("Combat"), { kind: "sourceIn", zone: "engaged" }, NO_PICK(IS_GUARD_SELF)] },
    instructions: [{ verb: "ImmediateAttack" }],
  },

  // 300076 Saddle-slasher. A:1: Archery X, X is 2 plus 1 for each Mount the players control. Shadow: with a Mount, the defender attaches it to the attacking enemy as a guarded objective, or the defending character is discarded after the attack resolves.
  { id: "300076:constant:1", cardCode: "300076", lines: ["300076:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archery", amount: { ...HELD_COUNT, plus: 2 }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300076:shadow:1",
    cardCode: "300076",
    lines: ["300076:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "attach", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "Pick", pick: MOUNTS_YOU }, { verb: "AttachGuard", guard: "attacker", to: "picked", detach: true, stayEngaged: true }] },
          { id: "discard", requires: { kind: "all", conditions: [CAN_PICK(MOUNTS_YOU), { kind: "undefended", is: false }] }, instructions: [{ verb: "AfterAttack", instructions: [{ verb: "Discard", target: { kind: "other" } }] }] },
        ],
      },
    ],
  },

  // 300077 Rein-ripper. A:1: when it attacks it is dealt 2 additional shadow cards; the engaged player may attach a Mount he controls to it as a guarded objective to cancel that. Shadow: the attacker gets +1 Attack for each Mount the players control.
  {
    id: "300077:forced:1",
    cardCode: "300077",
    lines: ["300077:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "attach", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "Pick", pick: MOUNTS_YOU }, { verb: "AttachGuard", guard: "self", to: "picked", detach: true, stayEngaged: true }] },
          { id: "deal", instructions: [{ verb: "DealShadowTo", target: "self", times: 2, inPlay: true }] },
        ],
      },
    ],
  },
  { id: "300077:shadow:1", cardCode: "300077", lines: ["300077:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: HELD_COUNT, until: "endOfAttack", target: "attacker" }] },

  // 300078 Bridle-biter. A:2: it engages the player who controls the most Mount objectives (a tie: the first player chooses among them). Shadow: it is put into play engaged with the defender and dealt a shadow card.
  { id: "300078:whenRevealed:1", cardCode: "300078", lines: ["300078:A:2"], timing: "whenRevealed", instructions: [{ verb: "EngageSeatWithMost", pick: MOUNTS_YOU, controlled: true }] },
  { id: "300078:shadow:1", cardCode: "300078", lines: ["300078:A:3"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }, { verb: "DealShadowTo", target: "self", when: { kind: "sourceIn", zone: "engaged" } }] },

  // 300079 Pommel-pouncer. A:1: in the staging area with no Mount attached it takes the next Mount a player would claim, as its guarded objective (takesUnclaimedMount, eorl/mount-claim.ts; alep.faq-300071): one Mount only.
  {
    id: "300079:constant:1",
    cardCode: "300079",
    lines: ["300079:A:1"],
    timing: "constant",
    condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "staging" }, NO_PICK({ type: "enemy", control: "any", staging: true, isSource: true, guardsTrait: "Mount" })] },
    instructions: [{ verb: "ModifyStat", stat: "takesUnclaimedMount", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },

  // 300080 Spoiled Pasture. A:1: its threat X is 2 plus 2 for each Mount the players control. A:2: after a player loses control of a Mount (mountLost, eorl/mount-held.ts), his threat rises by 1. Shadow: the defender raises his threat by 1 for each Mount he controls.
  { id: "300080:constant:1", cardCode: "300080", lines: ["300080:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { ...HELD_COUNT, times: 2, plus: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "300080:forced:1", cardCode: "300080", lines: ["300080:A:2"], timing: "forced", trigger: "mountLost", subject: MOUNT_OBJECTIVE, instructions: [{ verb: "RaiseThreat", amount: 1, who: "eventSeat" }] },
  { id: "300080:shadow:1", cardCode: "300080", lines: ["300080:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: { count: MOUNTS_YOU }, when: CAN_PICK(MOUNTS_YOU) }] },

  // 300081 Horse Thieves' Hovel, 300082 Horse Lord's Lodge. A:1: when the players may travel they must travel to a non-vast location (mustTravelNonVast, eorl/vast-reads.ts; vast locations stay in the staging area). A:2: after the location leaves play explored, with fewer
  // than 1 Per Player enemies (locations) in play, cards are discarded until one is discarded, and it is added to the staging area.
  {
    id: "300081:constant:1",
    cardCode: "300081",
    lines: ["300081:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "mustTravelNonVast", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  {
    id: "300081:forced:1",
    cardCode: "300081",
    lines: ["300081:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "subjectExplored" },
    instructions: [
      { verb: "DiscardUntil", type: "enemy", reshuffle: true, when: { kind: "not", condition: { kind: "count", pick: ENEMY_IN_PLAY, min: 1, perPlayer: true } } },
      { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY("enemy") },
    ],
  },
  copyLine("300081:A:1", "300082:A:1"),
  {
    id: "300082:forced:1",
    cardCode: "300082",
    lines: ["300082:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "subjectExplored" },
    instructions: [
      { verb: "DiscardUntil", type: "location", reshuffle: true, when: { kind: "not", condition: { kind: "count", pick: { type: "location", control: "any", staging: true }, min: 1, perPlayer: true } } },
      ...FROM_DISCARD_TO_STAGING("location").slice(1),
    ],
  },

  // 300083 Thirst for Horse Blood. Each player who controls a Mount chooses, first player first: reveal an encounter card, or attach a Mount he controls to the enemy with the highest engagement cost that has no attachment, as a guarded objective.
  // With no Mount controlled by any player it gains surge.
  {
    id: "300083:whenRevealed:1",
    cardCode: "300083",
    lines: ["300083:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: NO_PICK(MOUNTS_HELD) },
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "reveal", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "RevealEncounter" }] },
            {
              id: "attach",
              requires: { kind: "all", conditions: [CAN_PICK(MOUNTS_YOU), CAN_PICK({ type: "enemy", control: "any", staging: true, highestEngagementCost: true, hasAttachment: { none: true } })] },
              instructions: [
                { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, highestEngagementCost: true, hasAttachment: { none: true } } },
                { verb: "Pick", pick: MOUNTS_YOU },
                { verb: "AttachGuard", guard: "previous", to: "picked", detach: true, stayEngaged: true },
              ],
            },
          ],
        },
      ]),
    ],
  },

  // 300084 Overburdened. A:1: each player who controls more than 2 attachments discards 1 (2 with more than 5), a Mount excepted (the second check reads 5 or more because the first discard already took one); with none discarded it gains surge. Shadow: the defender discards 1 random card from his hand.
  {
    id: "300084:whenRevealed:1",
    cardCode: "300084",
    lines: ["300084:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        { verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true }, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 3 } },
        { verb: "Discard", target: { kind: "picked" }, counted: true, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 3 } },
        { verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true }, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 5 } },
        { verb: "Discard", target: { kind: "picked" }, counted: true, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 5 } },
      ]),
      { verb: "GainSurge", when: { kind: "noneDiscarded" } },
    ],
  },
  { id: "300084:shadow:1", cardCode: "300084", lines: ["300084:A:2"], timing: "shadow", instructions: [{ verb: "DiscardRandomFromHand" }] },
];
