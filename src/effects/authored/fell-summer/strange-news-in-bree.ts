import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";
import { consideredEngaged } from "../considered-engaged.ts";

// Records for Strange News in Bree (fell-summer cycle part 4, no campaign card). Every line is read from the scan ledger (data/printed/fell-summer.json); the readings are in docs/scenarios/fell-summer/strange-news-in-bree.md. The shared sets' cards
// have their records elsewhere, and 308020:B:3 is a template's. Control the Town, Bree Crowd and the cards under Thieves in the Night are the bree part of the family (src/rules/families/fellsummer/bree/).
// Rules: rr.engaged, rr.forced, rr.travel, rr.cost, alep.turncoat-characters, alep.last-gasp (data/rules/entries.json).

const TOWN = "Control the Town";
const CROWD = "Bree Crowd";
const SCHEME_CODES = ["308012", "308013", "308014", "308015", "308016", "308017"];

const BREE_TOWN: PickSpec = { type: "card", control: "any", names: [TOWN], side: "A" };
const PEOPLE_OF_BREE: Condition = { kind: "count", pick: BREE_TOWN, min: 1 };
const WOLVES_RULE: Condition = { kind: "count", pick: BREE_TOWN, max: 0 };
const townHolds = (progress: number): Condition => ({ kind: "count", pick: { type: "card", control: "any", names: [TOWN], minProgress: progress }, min: 1 });
const TOWN_PROGRESS = { stat: "progress", ofNamed: TOWN } as const;
const WOLF_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Wolf-cult" };
const WOLF_ENGAGED: PickSpec = { type: "enemy", control: "any", engaged: "you", trait: "Wolf-cult", fell: "breeDamageable" };
const CROWD_PICK: PickSpec = { type: "enemy", control: "any", stagingOnly: true, names: [CROWD] };
const SCHEMES: PickSpec = { type: "card", control: "any", trait: "Scheme" };

const flag = (stat: "cannotHaveAttachments" | "cannotTakeDamage" | "cannotLeaveStaging" | "cannotBeEngaged" | "breeShortfall" | "breeTurnsSlain"): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay" });
const threatIs = (times?: number): Instruction => ({ verb: "ModifyStat", stat: "threat", amount: { players: true, ...(times ? { times } : {}) }, until: "whileSourceInPlay" });
type Amount = Extract<Instruction, { verb: "RemoveProgressFrom" }>["amount"];
const removeFromTown = (amount: Amount) => ({ verb: "RemoveProgressFrom" as const, amount, named: TOWN });
const placeOnTown = (amount: Extract<Instruction, { verb: "PlaceProgressOnNamed" }>["amount"]) => ({ verb: "PlaceProgressOnNamed" as const, name: TOWN, amount });
// "Bree Crowd makes an immediate attack": it lies in the staging area, engaged with no one.
const crowdAttacks = (who?: "firstPlayer") => [{ verb: "Pick" as const, pick: CROWD_PICK }, { verb: "AttackFromStaging" as const, ...(who ? { who } : {}) }];

/** "Forced: At the end of the round, ..." on a quest or a location. */
const atRoundEnd = (code: string, line: string, instructions: Instruction[], n = 1): Effect => ({ id: `${code}:forced:${n}`, cardCode: code, lines: [line], timing: "forced", trigger: "endOfRound", instructions });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 308012 A Web of Lies. The first player picks among one player's tied allies.
  { id: "308012:whenRevealed:1", cardCode: "308012", lines: ["308012:A:1"], timing: "whenRevealed", instructions: [{ verb: "AddSetAsideToStaging", code: "308018" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "BreeTurnCostliest" }] }] },
  atRoundEnd("308012", "308012:A:2", [removeFromTown({ fell: "breeHalfSusie" })]),
  { id: "308012:forced:2", cardCode: "308012", lines: ["308012:A:3"], timing: "forced", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", names: ["Susie the Spider"] }, instructions: [{ verb: "BreeDefeatQuest" }] },

  // 308013 Control the Market. The 1 resource more is asked after the play.
  {
    id: "308013:forced:1", cardCode: "308013", lines: ["308013:A:1"], timing: "forced", trigger: "played", subject: { type: "card", control: "any" }, condition: { kind: "not", condition: { kind: "fell", is: "breePlayedElsewhere" } },
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
      { id: "resource", requires: { kind: "fell", is: "breeCanPayMore" }, instructions: [{ verb: "BreeMarketPay" }] },
    ] }],
  },
  atRoundEnd("308013", "308013:A:2", [removeFromTown({ fell: "breeHighestCost" })], 2),

  // 308014 Isolated and Lost. The ally's controller chooses.
  { id: "308014:constant:1", cardCode: "308014", lines: ["308014:A:1"], timing: "constant", instructions: (["loseRanged", "loseSentinel"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "whileSourceInPlay" as const, holders: { type: "character" as const, control: "any" as const } })) },
  {
    id: "308014:forced:1", cardCode: "308014", lines: ["308014:A:2"], timing: "forced", trigger: "committed", subject: { type: "ally", control: "any" },
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "damage", instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }] },
      { id: "willpower", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 1, subtract: true, until: "endOfPhase", target: "subject" }] },
    ] }],
  },
  atRoundEnd("308014", "308014:A:3", [removeFromTown({ highestThreat: true, every: 10 })], 2),

  // 308015 Seditious Rumors. Only the card this player's discard put there is read, so an empty deck changes nothing for that player alone.
  atRoundEnd("308015", "308015:A:1", [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [
    { verb: "DiscardFromDeck", amount: 1 },
    { verb: "Pick", pick: { type: "card", control: "you", from: "discard", discardedHere: true } },
    { verb: "RaiseThreat", amount: { stat: "cost", of: "picked", printed: true }, who: "actor" },
    { verb: "RemoveProgressFrom", amount: { stat: "cost", of: "picked", printed: true }, named: TOWN, when: { kind: "firstPlayer" } },
  ] }]),

  // 308016 They're Everywhere!
  atRoundEnd("308016", "308016:A:1", [removeFromTown({ count: WOLF_ENEMY }), { verb: "DiscardEncounterTop", count: { players: true } }, { verb: "StageDiscarded", type: "enemy", trait: "Wolf-cult" }]),

  // 308017 Thieves in the Night.
  atRoundEnd("308017", "308017:A:1", [{ verb: "BreeStashRandom" }, removeFromTown({ fell: "breeStashCost" })]),
  {
    // After the defeat, so that each player may choose; the cards stay under the card in the victory display.
    id: "308017:forced:2", cardCode: "308017", lines: ["308017:A:2"], timing: "forced", trigger: "questDefeated", subject: "self",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Each", pick: { type: "card", control: "any", fell: "breeStash" }, upTo: 2, instructions: [{ verb: "BreeReturnStashed" }] }] }, { verb: "BreeDiscardStash" }],
  },

  // 308018 Susie the Spider.
  { id: "308018:constant:1", cardCode: "308018", lines: ["308018:A:1"], timing: "constant", instructions: [flag("cannotHaveAttachments")] },
  { id: "308018:constant:2", cardCode: "308018", lines: ["308018:A:1"], timing: "constant", condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true, turnedAlly: true }, min: 1 }, instructions: [flag("cannotTakeDamage")] },

  // 308019 Orc-eyes. He prints "-" for defense and hit points, so no damage is placed on him.
  { id: "308019:constant:1", cardCode: "308019", lines: ["308019:A:1"], timing: "constant", instructions: [flag("cannotLeaveStaging"), flag("cannotBeEngaged"), flag("cannotTakeDamage")] },
  { id: "308019:constant:2", cardCode: "308019", lines: ["308019:A:2"], timing: "constant", instructions: [flag("breeTurnsSlain")] },

  // 308020 Tribute to Gaur, and Wolfsbane Jack on its side B.
  { id: "308020:constant:1", cardCode: "308020", lines: ["308020:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "breeTownLocked", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "308020:forced:1", cardCode: "308020", lines: ["308020:A:2"], timing: "forced", trigger: "becameCurrentQuest", subject: "self",
    instructions: [{ verb: "BreeLastGasps", each: WOLF_ENEMY }],
  },
  { id: "308020:forced:2", cardCode: "308020", lines: ["308020:A:3"], timing: "forced", trigger: "questDefeating", instructions: [{ verb: "FlipToBackWhenDefeated" }] },
  { id: "308020:constant:2", cardCode: "308020", lines: ["308020:B:2"], timing: "constant", instructions: [{ verb: "ControlledBy", who: "firstPlayer", card: "self", intoPlay: true, follows: true }] },

  // 308021 The Prancing Pony.
  atRoundEnd("308021", "308021:A:1", [removeFromTown(2)]),
  {
    id: "308021:forced:2", cardCode: "308021", lines: ["308021:A:2"], timing: "forced", trigger: "leftPlay", subject: "self",
    instructions: [{ verb: "RevealSideQuest" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", trait: "Wolf-cult", type: "enemy", to: "staging", different: true }] }, { verb: "ShuffleEncounterDeck" }],
  },

  // 308022 Bree Crowd, Nervous side up and Panicked side up.
  { id: "308022:constant:1", cardCode: "308022", lines: ["308022:A:1"], timing: "constant", instructions: [threatIs(), flag("cannotLeaveStaging"), flag("cannotBeEngaged"), flag("cannotTakeDamage")] },
  { id: "308022:constant:2", cardCode: "308022", lines: ["308022:B:1"], timing: "constant", instructions: [threatIs(2), flag("cannotLeaveStaging"), flag("cannotBeEngaged"), flag("cannotTakeDamage")] },
  // Considered engaged while the player's threat is at least 35, which is also its engagement cost on this side (core/engaged.ts).
  { id: "308022:constant:3", cardCode: "308022", lines: ["308022:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagedByCost", amount: 35, until: "whileSourceInPlay" }] },

  // 308023 Control the Town.
  { id: "308023:constant:1", cardCode: "308023", lines: ["308023:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "progressCeiling", amount: 10, until: "whileSourceInPlay" }, { verb: "BreeTownArrives", progress: 6 }] },
  { id: "308023:constant:2", cardCode: "308023", lines: ["308023:A:2"], timing: "constant", instructions: [{ verb: "BreeFlipWhenEmpty" }] },
  { id: "308023:constant:3", cardCode: "308023", lines: ["308023:B:1"], timing: "constant", instructions: [{ verb: "BreeTownArrives", progress: 4 }] },
  { id: "308023:constant:4", cardCode: "308023", lines: ["308023:B:2"], timing: "constant", instructions: [flag("breeShortfall")] },
  {
    id: "308023:response:1", cardCode: "308023", lines: ["308023:B:3"], timing: "response", trigger: "progressPlacedOnSelf", subject: "self",
    condition: { kind: "all", conditions: [{ kind: "matches", card: "self", pick: { type: "card", control: "any", minProgress: 10 } }, { kind: "flag", stat: "breeTownLocked", holder: "table", is: false }] },
    instructions: [{ verb: "BreeFlipTown" }],
  },

  // 308024 Bree Vigilante.
  {
    id: "308024:forced:1", cardCode: "308024", lines: ["308024:A:2"], timing: "forced", trigger: "engaged", subject: "self",
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "enemy", requires: { kind: "canPick", pick: WOLF_ENGAGED }, instructions: [{ verb: "Pick", pick: WOLF_ENGAGED }, { verb: "DamageCard", amount: 2 }] },
      { id: "character", instructions: [{ verb: "Pick", pick: { type: "character", control: "you" } }, { verb: "DamageCard", amount: 2 }] },
    ] }],
  },
  { id: "308024:shadow:1", cardCode: "308024", lines: ["308024:A:3"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "attacker" }, { verb: "DamageCard", amount: 1, target: "defender" }] },

  // 308025 Shady Collector.
  {
    id: "308025:forced:1", cardCode: "308025", lines: ["308025:A:1"], timing: "forced", trigger: "lastGasp", subject: "self",
    instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", hasResources: true } }, { verb: "DiscardResources", amount: 1 }, removeFromTown(2)],
  },

  // 308026 Dark Alleyway.
  { id: "308026:forced:1", cardCode: "308026", lines: ["308026:A:1"], timing: "forced", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", trait: "Wolf-cult" }, condition: { kind: "sourceIn", zone: "activeLocation" }, instructions: [placeOnTown(1)] },
  { id: "308026:travel:1", cardCode: "308026", lines: ["308026:A:2"], timing: "travel", instructions: [{ verb: "DiscardEncounterTop", count: { players: true } }, { verb: "StageDiscarded", type: "enemy" }] },
  {
    id: "308026:shadow:1", cardCode: "308026", lines: ["308026:A:3"], timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 3, who: "actor" }] }, { id: "town", requires: townHolds(1), instructions: [removeFromTown(1)] }] }],
  },

  // 308027 Bree Market.
  { id: "308027:response:1", cardCode: "308027", lines: ["308027:A:1"], timing: "response", trigger: "traveled", subject: "self", condition: { kind: "fell", is: "breeTownTakes" }, instructions: [placeOnTown({ players: true })] },
  { id: "308027:travel:1", cardCode: "308027", lines: ["308027:A:2"], timing: "travel", instructions: [{ verb: "EachPlayerSpends", amount: 1 }] },

  // 308028 Bree Guardhouse.
  { id: "308028:response:1", cardCode: "308028", lines: ["308028:A:1"], timing: "response", trigger: "locationExplored", subject: "self", condition: { kind: "fell", is: "breeTownOrLocationTakes" }, instructions: [{ verb: "BreePlaceOnTown", amount: 2 }] },
  { id: "308028:shadow:1", cardCode: "308028", lines: ["308028:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "endOfAttack", target: "defender" }] },

  // 308029 Town Square.
  {
    id: "308029:constant:1", cardCode: "308029", lines: ["308029:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" },
    instructions: (["threat", "attack"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "whileSourceInPlay" as const, holders: WOLF_ENEMY, doesNotStack: true as const })),
  },
  { id: "308029:travel:1", cardCode: "308029", lines: ["308029:A:2"], timing: "travel", instructions: [{ verb: "Pick", pick: { type: "card", control: "any", sideQuest: true, minProgress: 2 } }, { verb: "RemoveProgressFrom", amount: 2, target: "picked" }] },
  {
    id: "308029:shadow:1", cardCode: "308029", lines: ["308029:A:3"], timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "town", requires: townHolds(2), instructions: [removeFromTown(2)] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }] }] }],
  },

  // 308030 Tavern.
  { id: "308030:constant:1", cardCode: "308030", lines: ["308030:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: { type: "hero", control: "any", committed: true } }, until: "whileSourceInPlay" }] },
  { id: "308030:travel:1", cardCode: "308030", lines: ["308030:A:2"], timing: "travel", instructions: crowdAttacks("firstPlayer") },
  { id: "308030:shadow:1", cardCode: "308030", lines: ["308030:A:3"], timing: "shadow", instructions: [{ verb: "MoveEncounterCard", card: "self", to: "staging" }, { verb: "BreePlaceOnTown", amount: 2 }] },

  // 308031 Riot!
  { id: "308031:whenRevealed:1", cardCode: "308031", lines: ["308031:A:1"], timing: "whenRevealed", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: crowdAttacks() }] },
  { id: "308031:shadow:1", cardCode: "308031", lines: ["308031:A:2"], timing: "shadow", instructions: [{ verb: "TriggerLastGasp", of: "attacker" }] },

  // 308032 Rumors of Gaur.
  {
    id: "308032:whenRevealed:1", cardCode: "308032", lines: ["308032:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "BreeLastGasps", each: { type: "enemy", control: "any", engaged: "you", trait: "Wolf-cult" }, by: "actor" }] },
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "optionTaken", id: "lastGasp" } } },
    ],
  },
  {
    id: "308032:shadow:1", cardCode: "308032", lines: ["308032:A:2"], timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: PEOPLE_OF_BREE },
      { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker", when: WOLVES_RULE },
    ],
  },

  // 308033 All According to Plan.
  {
    id: "308033:whenRevealed:1", cardCode: "308033", lines: ["308033:A:1"], timing: "whenRevealed",
    instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "Choose", who: "firstPlayer", options: [
      { id: "town", instructions: [removeFromTown(TOWN_PROGRESS)] },
      { id: "damage", requires: { kind: "fell", is: "breeTownDamageFits" }, instructions: [{ verb: "AssignDamage", amount: TOWN_PROGRESS, pick: { type: "character", control: "you" } }] },
    ] }],
  },
  { id: "308033:shadow:1", cardCode: "308033", lines: ["308033:A:2"], timing: "shadow", instructions: [removeFromTown(2)] },

  // 308034 Something's Amiss. The set-aside cards, the Pony and the two staging cards are the data's.
  { id: "308034:setup:1", cardCode: "308034", lines: ["308034:A:1"], timing: "setup", instructions: [{ verb: "FormPile", pile: "sideQuests", codes: SCHEME_CODES }, { verb: "ShufflePile", pile: "sideQuests" }, placeOnTown(6)] },
  { id: "308034:forced:1", cardCode: "308034", lines: ["308034:B:1"], timing: "forced", trigger: "questDefeated", subject: SCHEMES, instructions: [{ verb: "AdvanceStage" }] },

  // 308035 Creeping Shadow.
  {
    id: "308035:whenRevealed:1", cardCode: "308035", lines: ["308035:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "RevealSideQuest" },
      { verb: "AddSetAsideToStaging", code: "308019" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [
        { id: "threat", requires: PEOPLE_OF_BREE, instructions: [{ verb: "LowerThreat", amount: 3, who: "actor" }] },
        { id: "heal", requires: { kind: "all", conditions: [PEOPLE_OF_BREE, { kind: "canPick", pick: { type: "character", control: "you", damaged: true } }] }, instructions: [{ verb: "Pick", pick: { type: "character", control: "you", damaged: true } }, { verb: "Heal", all: true }] },
      ] }] },
    ],
  },
  {
    id: "308035:forced:1", cardCode: "308035", lines: ["308035:B:1"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Combat" },
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [
      { id: "attack", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true, names: ["Orc-eyes"] } }, { verb: "AttackFromStaging", who: "firstPlayer" }] },
      { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }] },
    ] }],
  },
  {
    id: "308035:forced:2", cardCode: "308035", lines: ["308035:B:2"], timing: "forced", trigger: "questDefeated", subject: SCHEMES,
    instructions: [
      { verb: "AdvanceStage", when: { kind: "count", pick: { type: "card", control: "any", from: "victory", trait: "Scheme" }, min: 3 } },
      { verb: "RevealSideQuest", when: { kind: "count", pick: { type: "card", control: "any", from: "victory", trait: "Scheme" }, max: 2 } },
    ],
  },

  // 308036 The Final Plot. The Bree side empties and turns over (the sweep) before Tribute to Gaur arrives.
  { id: "308036:whenRevealed:1", cardCode: "308036", lines: ["308036:A:1"], timing: "whenRevealed", instructions: [{ verb: "RemoveAllProgress", pick: BREE_TOWN }, { verb: "AddSetAsideToStaging", code: "308020" }] },
  { id: "308036:constant:1", cardCode: "308036", lines: ["308036:B:1"], timing: "constant", instructions: consideredEngaged({ type: "enemy", control: "any", stagingOnly: true, names: ["Orc-eyes"] }) },
  atRoundEnd("308036", "308036:B:2", [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [
    { verb: "DiscardUntil", type: "enemy", trait: "Wolf-cult", reshuffle: true, when: { kind: "count", pick: { type: "enemy", control: "any", engaged: "you", nonUnique: true }, max: 0 } },
    { verb: "MoveEncounterCard", card: "picked", to: "engaged", when: { kind: "count", pick: { type: "enemy", control: "any", engaged: "you", nonUnique: true }, max: 0 } },
  ] }]),
  { id: "308036:constant:2", cardCode: "308036", lines: ["308036:B:3"], timing: "constant", condition: PEOPLE_OF_BREE, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
