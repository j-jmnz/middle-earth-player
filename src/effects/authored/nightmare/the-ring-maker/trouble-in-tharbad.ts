import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// Trouble in Tharbad Nightmare (deck 9033, data/printed/nightmare.json). The setup card raises each player's starting threat by 5 and bars progress on The Crossing at Tharbad while Bellach is in play; side B is the recipe the build applies. The cards lower the players'
// threat elimination level (`eliminationReduction`, `EliminateAtLevel`: the box's own flag and verb, src/catalog/families/ring-maker.ts), remove time counters from the current quest and engage enemies. The readings are in docs/scenarios/the-ring-maker/trouble-in-tharbad.md (Nightmare).
// Rules: rm.threat-elimination-level, rm.time-x, rr.initial-threat-level, rr.threat-elimination-level, rr.cannot, rr.in-play-and-out-of-play, rr.effects, rr.then, rr.engaged, rr.surge, rr.doomed-x, rr.shadow-effects, rr.first-player, rr.travel, rr.attachment-cards, faq.additional-attacks, faq.enemy-attacks-outside-combat, faq.last-encounter-card (data/rules/entries.json).
const BELLACH = "Bellach";
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const ATTACHED: Condition = { kind: "sourceIn", zone: "attached" };
const UNDEFENDED: Condition = { kind: "undefended" };
const NOT_UNDEFENDED: Condition = { kind: "undefended", is: false };
const MY_HERO: PickSpec = { type: "hero", control: "you" };
const PATROL_HOST: PickSpec = { type: "location", control: "any", stagingOnly: true, nonUnique: true, who: "firstPlayer", hasAttachment: { names: ["Tharbad Patrol"], none: true } };
const OWN_ALLY: PickSpec = { type: "ally", control: "you" };
const COUNTER_ON_QUEST: Condition = { kind: "less", left: 0, right: { stat: "resources", of: "questStage" } };
const ALLIES_OF_ONE_PLAYER = { mostPerPlayer: { type: "ally", control: "you" } } as const;
const THREAT_LOW: Condition = { kind: "threat", max: 20 };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "Remove 1 time counter from the current quest" as the option of a choice: offered only while a counter is there and none is barred (rm.time-x, 08075:A:2; rr.effects).
const TIME_OPTION = (amount: 1 | "all"): Extract<Instruction, { verb: "Choose" }>["options"][number] => ({
  id: "time",
  requires: { kind: "all", conditions: [COUNTER_ON_QUEST, { kind: "flag", stat: "timeBarred", holder: "table", is: false }] },
  instructions: [{ verb: "RemoveTimeFromQuest", amount: amount === "all" ? { stat: "resources", of: "questStage" } : 1 }],
});
// "Reduce each player's threat elimination level by N" (permanent, rm.threat-elimination-level): each seat's reduction grows, then the players at or above the new level are out.
const reduceLevel = (amount: number, when?: Condition): Extract<Instruction, { verb: "ModifyStat" }>[] => [{ verb: "ModifyStat", stat: "eliminationReduction", amount, until: "endOfGame", target: "eachSeat", ...(when ? { when } : {}) }];
const attackPlus = (amount: number, when: Condition): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", when });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903301 Trouble in Tharbad Nightmare. A:2 (Setup): each player's starting threat is raised by 5. A:3: while Bellach is in play no progress can be placed on The Crossing at Tharbad.
  { id: "903301:setup:1", cardCode: "903301", lines: ["903301:A:2"], timing: "setup", instructions: [{ verb: "RaiseThreat", amount: 5, who: "eachSeat" }] },
  {
    id: "903301:constant:1",
    cardCode: "903301",
    lines: ["903301:A:3"],
    timing: "constant",
    condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true, names: [BELLACH] }, min: 1 },
    instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", staging: true, names: ["The Crossing at Tharbad"] } }],
  },

  // 903302 Bellach's Hunter. A:1: while any player controls 5 or more allies it has 20 less engagement cost. A:2: after it engages a player, that player removes all time counters from the current quest or deals 5 damage to a hero he controls (an option that changes nothing is not offered).
  {
    id: "903302:constant:1",
    cardCode: "903302",
    lines: ["903302:A:1"],
    timing: "constant",
    condition: { kind: "less", left: 4, right: ALLIES_OF_ONE_PLAYER },
    instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: 20, subtract: true, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "903302:forced:1",
    cardCode: "903302",
    lines: ["903302:A:2"],
    timing: "forced",
    trigger: "engaged",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [TIME_OPTION("all"), { id: "damage", requires: { kind: "canPick", pick: MY_HERO }, instructions: [{ verb: "Pick", pick: MY_HERO }, { verb: "DamageCard", amount: 5, target: "picked" }] }],
      },
    ],
  },

  // 903303 Orc Seeker. A:1: the first player either reduces each player's threat elimination level by 2 or has Orc Seeker engage him and make an immediate attack. A:2 (Shadow): each player's level is reduced by 2, by 5 if the attack is undefended.
  {
    id: "903303:whenRevealed:1",
    cardCode: "903303",
    lines: ["903303:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ActAs", who: "firstPlayer" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "reduce", instructions: reduceLevel(2) },
          { id: "attack", instructions: [{ verb: "Engage", target: "self" }, { verb: "ImmediateAttack" }] },
        ],
      },
      // The players at or above the new level are out; the engine reads the levels as they stand (nothing changes after the attack option).
      { verb: "EliminateAtLevel" },
    ],
  },
  { id: "903303:shadow:1", cardCode: "903303", lines: ["903303:A:2"], timing: "shadow", instructions: [...reduceLevel(2, NOT_UNDEFENDED), ...reduceLevel(5, UNDEFENDED), { verb: "EliminateAtLevel" }] },

  // 903304 Blood Hound. A:1: after it engages a player he raises his threat by 5. A:2 (Shadow): the defending player either raises his threat by 10 or the attacking enemy makes an additional attack against him after this one.
  { id: "903304:forced:1", cardCode: "903304", lines: ["903304:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] },
  {
    id: "903304:shadow:1",
    cardCode: "903304",
    lines: ["903304:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "raise", instructions: [{ verb: "RaiseThreat", amount: 10, who: "actor" }] }, { id: "attack", instructions: [{ verb: "ImmediateAttack", afterThis: true }] }] }],
  },

  // 903305 City of Spies. A:1: while it is in the staging area it gains a Forced effect: when a player commits a character to the quest he raises his threat by 1; the oldest copy in the staging area alone holds it.
  { id: "903305:constant:1", cardCode: "903305", lines: ["903305:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "spiesOnCommit", amount: 1, until: "whileSourceInPlay", target: "self", doesNotStack: true }] },
  {
    id: "903305:forced:1",
    cardCode: "903305",
    lines: ["903305:A:1"],
    timing: "forced",
    trigger: "committed",
    subject: { type: "character", control: "any" },
    condition: { kind: "flag", stat: "spiesOnCommit", holder: "self" },
    instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }],
  },

  // 903306 Dark Pathway. A:1: while it is the active location the first treachery without printed surge revealed in a quest phase gains surge. A:2 (Shadow): the defending player either removes 1 time counter from the current quest or treats the attack as undefended (offered only with a defender).
  { id: "903306:constant:1", cardCode: "903306", lines: ["903306:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "FirstTreacheryWithoutSurgeSurges" }] },
  {
    id: "903306:shadow:1",
    cardCode: "903306",
    lines: ["903306:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [TIME_OPTION(1), { id: "undefended", requires: NOT_UNDEFENDED, instructions: [{ verb: "ConsiderUndefended" }] }] }],
  },

  // 903307 Waylaid by Agents. A:1: each player in turn removes 1 time counter from the quest or discards an ally he controls; then, if any player's threat is 20 or less, it gains doomed 3 (each player raises his threat by 3). A:2 (Shadow): +1 Attack, +3 instead if the defending player's threat is 20 or less.
  {
    id: "903307:whenRevealed:1",
    cardCode: "903307",
    lines: ["903307:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [TIME_OPTION(1), { id: "ally", requires: { kind: "canPick", pick: OWN_ALLY }, instructions: [{ verb: "Pick", pick: OWN_ALLY }, { verb: "Discard", target: { kind: "picked" } }] }],
        },
      ]),
      { verb: "Doomed", amount: 3, when: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "anyThreat", max: 20 }] } },
    ],
  },
  { id: "903307:shadow:1", cardCode: "903307", lines: ["903307:A:2"], timing: "shadow", instructions: [attackPlus(1, { kind: "not", condition: THREAT_LOW }), attackPlus(3, THREAT_LOW)] },

  // 903308 Tharbad Patrol (Surge is the keyword). A:2: the first player attaches it to a non-unique location in the staging area that holds no copy of it (with none it is discarded). Forced: after the players travel to the host, each player discards the top 2 cards of the encounter deck and engages each enemy he discarded.
  {
    id: "903308:whenRevealed:1",
    cardCode: "903308",
    lines: ["903308:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: PATROL_HOST }, { verb: "AttachSelfToPicked", when: { kind: "canPick", pick: PATROL_HOST } }],
  },
  { id: "903308:constant:1", cardCode: "903308", lines: ["903308:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }, { verb: "AttachesTo", hosts: [{ type: "location", control: "any", nonUnique: true }], limitPerHost: true }] },
  {
    id: "903308:forced:1",
    cardCode: "903308",
    lines: ["903308:A:2"],
    timing: "forced",
    trigger: "traveled",
    subject: "host",
    condition: ATTACHED,
    instructions: [EACH_PLAYER([{ verb: "DiscardEncounterTop", count: 2 }, { verb: "EngageEachDiscarded" }])],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
