import type { Effect } from "../../../catalog/boundary.ts";

import { copyLine, withCopies } from "../reprint.ts";
import { MOUNT_CARDS } from "./the-horse-lords-ire-mounts.ts";
import { STAGES } from "./the-horse-lords-ire-quest.ts";
import { EACH_PLAYER, NO_PICK, CAN_PICK, PHASE, PICKED_OUT_OF_PLAY, VAST_LOCATION, VAST_ACTIVE, VAST_STAGED, ALLY_YOU, CHARACTER_YOU, THIS_ENEMY, HOST_IS_ENEMY, ATTACKS_ME, rohan } from "./the-horse-lords-ire-kit.ts";

// Records for The Horse Lord's Ire (Children of Eorl part 3, fan-made). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json). The Mount objectives, their claim, mountLost and the
// flags are the eorl family's (src/rules/families/eorl: mount-claim.ts, mount-held.ts, attackers.ts, vast-reads.ts, pick.ts); Guarded (enemy or location) is the objectives family's GuardObjective with `types`. The readings of each line are in
// docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md. The four Rohan locations print the corrected wording of alep.errata.300021 to alep.errata.300024 ("no vast active location"); the Mount rules are alep.faq-300071.
// Rules: alep.vast, alep.errata.300021, alep.errata.300022, alep.errata.300023, alep.errata.300024, alep.faq-300071, wor.guarded-x, emce.guarded-x, rr.guarded, rr.restricted, rr.surge, rr.forced, rr.damage, rr.first-player, rr.travel, rr.active-location (data/rules/entries.json).

const ROHAN_AND_ORCS: readonly (Effect | ReturnType<typeof copyLine>)[] = [
  // 300021 Wild Country, 300022 Endless Grasslands, 300023 Windworn Villages, 300024 Humpbacked Downs. Forced (alep.errata.300021 to .300024): at the end of the travel phase, if there is no vast active location (a game with no active location
  // included), each player deals 1 damage to a character he controls, exhausts an ally he controls, chooses and discards 1 card, raises his threat by 1. Shadow: with a vast active location, 1 damage to the defender; an additional attack
  // (faq.additional-attacks); 1 attachment of the defender discarded; the defender raises his threat by 2.
  ...rohan(
    "300021",
    [EACH_PLAYER([{ verb: "Pick", pick: CHARACTER_YOU }, { verb: "DamageCard", amount: 1, target: "picked" }])],
    [{ verb: "DamageCard", amount: 1, target: "defender", when: CAN_PICK(VAST_ACTIVE) }],
  ),
  ...rohan(
    "300022",
    [EACH_PLAYER([{ verb: "Pick", pick: ALLY_YOU }, { verb: "Exhaust", target: { kind: "picked" } }])],
    [{ verb: "AfterAttack", when: CAN_PICK(VAST_ACTIVE), instructions: [{ verb: "ImmediateAttack" }] }],
  ),
  ...rohan(
    "300023",
    [EACH_PLAYER([{ verb: "DiscardFromHand", amount: 1 }])],
    [
      { verb: "Pick", pick: { type: "attachment", control: "any", attachedTo: "defender", nonObjective: true }, when: CAN_PICK(VAST_ACTIVE) },
      { verb: "Discard", target: { kind: "picked" }, when: CAN_PICK(VAST_ACTIVE) },
    ],
  ),
  ...rohan("300024", [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }], [{ verb: "RaiseThreat", amount: 2, when: CAN_PICK(VAST_ACTIVE) }]),

  // 300025 Ride Through the Night. A:1: each restricted attachment the players control is exhausted (a Mount on a hero included); with none ready to exhaust the card gains surge. Shadow: with a vast active location the defender cannot ready
  // until the end of the round.
  {
    id: "300025:whenRevealed:1",
    cardCode: "300025",
    lines: ["300025:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "all", conditions: [NO_PICK({ type: "attachment", control: "any", controlled: true, keyword: "restricted", state: "ready" }), NO_PICK({ type: "objective", control: "any", controlled: true, keyword: "restricted", state: "ready" })] } },
      { verb: "Each", pick: { type: "attachment", control: "any", controlled: true, keyword: "restricted", state: "ready" }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
      { verb: "Each", pick: { type: "objective", control: "any", controlled: true, keyword: "restricted", state: "ready" }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
    ],
  },
  { id: "300025:shadow:1", cardCode: "300025", lines: ["300025:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender", when: CAN_PICK(VAST_ACTIVE) }] },

  // 300026 The Green Sea. A:1: vast locations (staged and active) get +3 quest points and are immune to player card effects. A:2: at the beginning of the travel phase with no vast location in the staging area, cards are discarded until a vast
  // location is discarded, and it is added to the staging area.
  {
    id: "300026:constant:1",
    cardCode: "300026",
    lines: ["300026:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "questPoints", amount: 3, until: "whileSourceInPlay", holders: VAST_LOCATION },
      { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: VAST_LOCATION },
    ],
  },
  {
    id: "300026:forced:1",
    cardCode: "300026",
    lines: ["300026:A:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [PHASE("Travel"), NO_PICK(VAST_STAGED)] },
    instructions: [{ verb: "DiscardUntil", type: "location", vast: true, reshuffle: true }, { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY("location") }],
  },

  // 300041 Orc Battalion. A:1: no combat damage while fewer than 3 characters attack it (needsAttackers, eorl/attackers.ts). A:2: each character declared as an attacker against it takes 1 damage.
  { id: "300041:constant:1", cardCode: "300041", lines: ["300041:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "needsAttackers", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300041:forced:1",
    cardCode: "300041",
    lines: ["300041:A:2"],
    timing: "forced",
    trigger: "declaredAttacker",
    subject: { type: "character", control: "any" },
    condition: { kind: "matches", card: "other", pick: THIS_ENEMY },
    instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }],
  },

  // 300042 Servant of the Eye. A:2: when it attacks, the defending player raises his threat by 1. Shadow: the defender raises his threat by 2.
  { id: "300042:forced:1", cardCode: "300042", lines: ["300042:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "RaiseThreat", amount: 1, who: "defendingPlayer" }] },
  { id: "300042:shadow:1", cardCode: "300042", lines: ["300042:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 2 }] },

  // 300043 Black Land Scouts. A:1: at the beginning of the combat phase the first player chooses: each player raises his threat by 1, or 4 damage is dealt among characters in play. Shadow: 2 damage among characters the defender controls.
  {
    id: "300043:forced:1",
    cardCode: "300043",
    lines: ["300043:A:1"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: PHASE("Combat"),
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },
          { id: "dealDamage", instructions: [{ verb: "AssignDamage", amount: 4, pick: { type: "character", control: "any" } }] },
        ],
      },
    ],
  },
  { id: "300043:shadow:1", cardCode: "300043", lines: ["300043:A:2"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: 2, pick: CHARACTER_YOU }] },

  // 300044 Orcish Horse-butcher. A:1: when it deals damage to a character, the engaged player discards an attachment of that character (not a Mount) or raises his threat by 1. Shadow: the defender discards an attachment he controls (not a Mount) or raises his threat by 3.
  {
    id: "300044:forced:1",
    cardCode: "300044",
    lines: ["300044:A:1"],
    timing: "forced",
    trigger: "damagedByAttack",
    subject: { type: "character", control: "any" },
    condition: ATTACKS_ME,
    // The engaged player chooses and raises (the damaged character may be another player's: a Sentinel defender): the choice runs for the seat the enemy is engaged with.
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        seats: "engaged",
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              {
                id: "discard",
                requires: CAN_PICK({ type: "attachment", control: "any", onSubject: true, nonObjective: true }),
                instructions: [{ verb: "Pick", pick: { type: "attachment", control: "any", onSubject: true, nonObjective: true } }, { verb: "Discard", target: { kind: "picked" } }],
              },
              { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 1 }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "300044:shadow:1",
    cardCode: "300044",
    lines: ["300044:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "discard",
            requires: CAN_PICK({ type: "attachment", control: "you", nonObjective: true }),
            instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true } }, { verb: "Discard", target: { kind: "picked" } }],
          },
          { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 3 }] },
        ],
      },
    ],
  },

  // 300045 Crimson Banner. A:3: attached to the non-unique Orc enemy in play with the highest engagement cost. A:2: attached to an enemy it counts as a Condition attachment whose Forced effect raises each player's threat at the end of the round by
  // the number of Orc enemies in play.
  { id: "300045:constant:1", cardCode: "300045", lines: ["300045:A:2"], timing: "constant", condition: HOST_IS_ENEMY, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "300045:forced:1",
    cardCode: "300045",
    lines: ["300045:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: HOST_IS_ENEMY,
    instructions: [{ verb: "RaiseThreat", amount: { count: { type: "enemy", control: "any", staging: true, trait: "Orc" } }, who: "eachSeat" }],
  },
  {
    id: "300045:whenRevealed:1",
    cardCode: "300045",
    lines: ["300045:A:3"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, trait: "Orc", nonUnique: true, highestEngagementCost: true, who: "firstPlayer" } },
      { verb: "AttachSelfToPicked", when: CAN_PICK({ type: "enemy", control: "any", staging: true, trait: "Orc", nonUnique: true }) },
    ],
  },

  // 300046 White Mountain Reinforcements. A:1: each player not engaged with an enemy searches the encounter deck and discard pile for an enemy and puts it into play engaged with him; then the deck is shuffled. A:2: each shadow card with no
  // shadow effect gains "Shadow: Raise your threat by 1" (the table flag blankShadowGains, rules/combat/shadow.ts).
  {
    id: "300046:whenRevealed:1",
    cardCode: "300046",
    lines: ["300046:A:1"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "engaged", when: NO_PICK({ type: "enemy", control: "any", engaged: "you" }) }]), { verb: "ShuffleEncounterDeck" }],
  },
  { id: "300046:constant:1", cardCode: "300046", lines: ["300046:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "blankShadowGains", amount: 1, until: "whileSourceInPlay", target: "table" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([...ROHAN_AND_ORCS, ...MOUNT_CARDS, ...STAGES]);
// 300072:constant:1 and 300073:constant:1: the template gives the bonus to any host; the authored record gives it to a hero only (a Mount guarded by an enemy has no hero host).
export const AUTHORED_REPLACES: readonly string[] = ["300072:constant:1", "300073:constant:1"];
