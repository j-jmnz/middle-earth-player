import type { Condition, Effect } from "../../../catalog/boundary.ts";

import { ASSASSIN_AT_EDORAS, ASSASSIN_ENEMY, IRENSAGA, ORC_HOST_REMNANT, OTHERS_REVEAL, ROAD_TO_RUIN, SELF_FLAG, WINTER_IN_WESTEMNET } from "./mustering-of-the-rohirrim-kit.ts";

// The three Mustering side quests (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Assassins, Orc-host Remnant, Írensaga and the side quests). Each is set aside, revealed by stage 2 and, once defeated, flipped in place into an objective that stays in play (eorl/massing/mustering.ts):
// Host of Rohan (an ally under the first player), Folcwine (a Mount attached to a hero) and Devoted Determination (a Condition). The records of side B work only once the card shows it.
const ACT_AS_FIRST = { verb: "ActAs", who: "firstPlayer" } as const;
const ORC_HOST_NOT_DEFEATED: Condition = { kind: "inVictory", code: ORC_HOST_REMNANT, is: false };
const IRENSAGA_NOT_EXPLORED: Condition = { kind: "inVictory", code: IRENSAGA, is: false };
/** The When Revealed of a side is resolved on that side only: a card revealed shows side A, and the flipped card resolves the effects of side B (eorl/massing/mustering.ts). */
const SIDE_A: Condition = { kind: "faceUp", side: "A" };
const SIDE_B: Condition = { kind: "faceUp", side: "B" };
const HOST_EXHAUSTED: Condition = { kind: "matches", card: "self", pick: { type: "card", control: "any", state: "exhausted" } };

export const SIDE_QUEST_RECORDS: readonly Effect[] = [
  // 305165 Assassin at Edoras. A:1 the first player adds a set-aside Assassin chosen by the game's seed to the staging area, not revealed; each other player reveals an encounter card. A:2 Assassin enemies are immune to player card effects, and cannot take damage while this side quest
  // has any remaining quest points. A:3 it cannot be defeated while an Assassin enemy is in play.
  { id: "305165:whenRevealed:1", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:A:1"], timing: "whenRevealed", condition: SIDE_A, instructions: [ACT_AS_FIRST, { verb: "AddRandomSetAsideToStaging", trait: "Assassin" }, OTHERS_REVEAL] },
  { id: "305165:constant:1", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:A:2"], timing: "constant", condition: SIDE_A, instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: ASSASSIN_ENEMY }] },
  {
    id: "305165:constant:2",
    cardCode: ASSASSIN_AT_EDORAS,
    lines: ["305165:A:2"],
    timing: "constant",
    condition: { kind: "all", conditions: [SIDE_A, { kind: "less", left: { stat: "progress", of: "self" }, right: { stat: "questPoints", of: "self" } }] },
    instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: ASSASSIN_ENEMY }],
  },
  { id: "305165:constant:3", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:A:3"], timing: "constant", condition: { kind: "all", conditions: [SIDE_A, { kind: "enemyInPlay", trait: "Assassin", is: true }] }, instructions: [{ verb: "Restrict", what: "advance", thisStage: true }] },
  // 305165 side B, Host of Rohan (Sentinel is the card's keyword). B:2 immune to player card effects. B:3 the first player gains control of it as it is revealed. B:4 Action: the players as a group spend 2 resources to ready it (once each phase). B:5 if it leaves play it is removed from the game.
  { id: "305165:constant:4", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:B:2"], timing: "constant", condition: SIDE_B, instructions: [SELF_FLAG("immuneToPlayerCards")] },
  { id: "305165:whenRevealed:2", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:B:3"], timing: "whenRevealed", condition: SIDE_B, instructions: [{ verb: "TakeRevealedCard", who: "firstPlayer" }] },
  {
    id: "305165:action:1",
    cardCode: ASSASSIN_AT_EDORAS,
    lines: ["305165:B:4"],
    timing: "action",
    anyPlayer: true,
    limit: "oncePerPhase",
    condition: { kind: "all", conditions: [SIDE_B, { kind: "resources", min: 2, group: true }, HOST_EXHAUSTED] },
    instructions: [ACT_AS_FIRST, { verb: "SpendResources", amount: 2, group: true }, { verb: "Ready", target: "self" }],
  },
  { id: "305165:constant:5", cardCode: ASSASSIN_AT_EDORAS, lines: ["305165:B:5"], timing: "constant", condition: SIDE_B, instructions: [SELF_FLAG("removedWhenLeavesPlay")] },

  // 305166 Road to Ruin. A:1 the first player adds Orc-host Remnant from the set-aside cards to the staging area, not revealed, and deals 4 damage to it; each other player reveals an encounter card. A:2 at the end of the round it takes 1 damage. A:3 it cannot be defeated unless Orc-host Remnant is in the victory display.
  {
    id: "305166:whenRevealed:1",
    cardCode: ROAD_TO_RUIN,
    lines: ["305166:A:1"],
    timing: "whenRevealed", condition: SIDE_A,
    instructions: [ACT_AS_FIRST, { verb: "AddSetAsideToStaging", code: ORC_HOST_REMNANT }, { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Orc-host Remnant"] } }, { verb: "DamageCard", amount: 4, target: "picked" }, OTHERS_REVEAL],
  },
  {
    id: "305166:forced:1",
    cardCode: ROAD_TO_RUIN,
    lines: ["305166:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: SIDE_A,
    instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Orc-host Remnant"] } }, { verb: "DamageCard", amount: 1, target: "picked" }],
  },
  { id: "305166:constant:1", cardCode: ROAD_TO_RUIN, lines: ["305166:A:3"], timing: "constant", condition: { kind: "all", conditions: [SIDE_A, ORC_HOST_NOT_DEFEATED] }, instructions: [{ verb: "Restrict", what: "advance", thisStage: true }] },
  // 305166 side B, Folcwine (a Mount objective). B:1 When Revealed: the first player chooses a player, who takes control of it and attaches it to a hero they control. B:2 Action: exhaust it to either ready the attached hero or give it +1 Willpower, +1 Attack and +1 Defense until the end of the phase. B:3 if it leaves play it is removed from the game.
  {
    id: "305166:whenRevealed:2",
    cardCode: ROAD_TO_RUIN,
    lines: ["305166:B:1"],
    timing: "whenRevealed", condition: SIDE_B,
    instructions: [{ verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } }, { verb: "ActAs", who: "pickedPlayer" }, { verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "ClaimObjective" }],
  },
  {
    id: "305166:action:1",
    cardCode: ROAD_TO_RUIN,
    lines: ["305166:B:2"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "ready", requires: { kind: "matches", card: "host", pick: { type: "hero", control: "any", state: "exhausted" } }, instructions: [{ verb: "Ready", target: "host" }] },
          {
            id: "boost",
            instructions: [
              { verb: "ModifyStat", stat: "willpower", amount: 1, until: "endOfPhase", target: "host" },
              { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfPhase", target: "host" },
              { verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfPhase", target: "host" },
            ],
          },
        ],
      },
    ],
  },
  { id: "305166:constant:2", cardCode: ROAD_TO_RUIN, lines: ["305166:B:3"], timing: "constant", condition: SIDE_B, instructions: [SELF_FLAG("removedWhenLeavesPlay")] },

  // 305167 Winter in Westemnet. A:1 the first player adds Írensaga from the set-aside cards to the staging area, not revealed; each other player reveals an encounter card. A:2 enemies get +1 Threat and no engagement checks are made (the optional engagement of step 5.2 still happens).
  // A:3 it cannot be defeated unless Írensaga is in the victory display.
  { id: "305167:whenRevealed:1", cardCode: WINTER_IN_WESTEMNET, lines: ["305167:A:1"], timing: "whenRevealed", condition: SIDE_A, instructions: [ACT_AS_FIRST, { verb: "AddSetAsideToStaging", code: IRENSAGA }, OTHERS_REVEAL] },
  {
    id: "305167:constant:1",
    cardCode: WINTER_IN_WESTEMNET,
    lines: ["305167:A:2"],
    timing: "constant",
    condition: SIDE_A,
    instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }, { verb: "ModifyStat", stat: "noEngagementChecks", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  { id: "305167:constant:2", cardCode: WINTER_IN_WESTEMNET, lines: ["305167:A:3"], timing: "constant", condition: { kind: "all", conditions: [SIDE_A, IRENSAGA_NOT_EXPLORED] }, instructions: [{ verb: "Restrict", what: "advance", thisStage: true }] },
  // 305167 side B, Devoted Determination (a Condition objective). B:1 the first ally each player plays each round needs no resource match.
  {
    id: "305167:constant:3",
    cardCode: WINTER_IN_WESTEMNET,
    lines: ["305167:B:1"],
    timing: "constant",
    condition: SIDE_B,
    instructions: [{ verb: "IgnoreResourceMatch", pick: { type: "card", cardType: "ally", control: "you" }, firstEachRound: true, anyPlayer: true }],
  },
];
