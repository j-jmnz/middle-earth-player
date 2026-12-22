import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for The Brandywine Pursuit (fell-summer cycle part 6, no campaign card). Every line is read from the scan ledger (data/printed/fell-summer.json); the readings are in docs/scenarios/fell-summer/the-brandywine-pursuit.md.
// The two "leaves play" lines of Drogo Baggins come from a template (the generated LoseGame records); the Ruffians set's records are with the shared sets (pies-for-the-party.ts).
// Rules: alep.river-deck, rr.active-location, rr.restricted, rr.in-player-order, rr.running-out-of-cards.
const DROGO = "310086";
const RAFT = "310085";
const RIVER = ["310089", "310090", "310091", "310092", "310093", "310094", "310095", "310096"];

const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const RAFT_PICK: PickSpec = { type: "card", control: "any", trait: "Raft" };
const MY_RAFT: PickSpec = { type: "card", control: "you", trait: "Raft" };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const MY_READY: PickSpec = { type: "character", control: "you", state: "ready" };
const ALLY_IN_HAND: PickSpec = { type: "ally", control: "you", from: "hand", maxCost: 3 };
const CAN_PICK_READY: Condition = { kind: "canPick", pick: MY_READY };

const PICKED = { kind: "picked" } as const;
const discardPicked = (pick: PickSpec): Instruction[] => [{ verb: "Pick", pick }, { verb: "Discard", target: PICKED }];
const eachPlayer = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const canRemove = (min: number): Condition => ({ kind: "fell", is: "brandywineCanRemove", min });
const removeTokens = (amount: number, who?: "controller"): Instruction => ({ verb: "BrandywineRemoveRaftTokens", amount, ...(who ? { who } : {}) });
const eachRaft = (verb: "RemoveResourceTokens", amount: number): Instruction => ({ verb: "Each", pick: RAFT_PICK, instructions: [{ verb, amount, on: "picked" }] });
const constantFlag = (stat: Extract<Instruction, { verb: "ModifyStat" }>["stat"], target: "self" | "table" = "self"): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target });

// "Reveal the top card of the River deck and immediately travel to it" (310108:B:1): the revealed card is the picked one.
const NEXT_RIVER: Instruction[] = [{ verb: "AddFromPile", pile: "river", to: "staging", reveal: true }, { verb: "TravelTo", target: "picked", unlessActive: true }];

// Stage 1B and 2B: the Forced effect on an explored active location, and "cannot be defeated unless there are at least N locations in the victory display" (B:3). One record, so the next River location is travelled to before the stage advances (reading in the scenario's doc).
const stageRecords = (code: string, victory: number): Effect[] => [
  {
    id: `${code}:forced:1`, cardCode: code, lines: [`${code}:B:1`, `${code}:B:3`], timing: "forced", trigger: "activeExplored",
    instructions: [{ verb: "BrandywineNoteExplored" }, ...NEXT_RIVER, { verb: "AdvanceStage", when: { kind: "count", pick: { type: "location", control: "any", from: "victory" }, min: victory } }],
  },
  // A location explored in the staging area counts too (a Victory River location staged by the immune Girdley Island Shores, or Sandbank with Leave No Trace).
  {
    id: `${code}:forced:3`, cardCode: code, lines: [`${code}:B:3`], timing: "forced", trigger: "exploredInStaging",
    instructions: [{ verb: "AdvanceStage", when: { kind: "count", pick: { type: "location", control: "any", from: "victory" }, min: victory } }],
  },
  {
    id: `${code}:forced:2`, cardCode: code, lines: [`${code}:B:2`], timing: "forced", trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "fell", is: "brandywineNoneExplored" }] },
    instructions: [{ verb: "DiscardEncounterTop", count: { players: true } }, { verb: "StageDiscarded", type: "enemy", trait: "Brigand" }],
  },
];

// "(2 ... instead if there are 3 or more players in the game)" (310089:A:2, 310093:A:2, 310094:A:1): the second copy of the step.
const MANY_PLAYERS: Condition = { kind: "less", left: 2, right: { players: true } };

// "Discard cards from the encounter deck until 1 [trait] enemy is discarded ... Add each discarded enemy to the staging area" (310089:A:2, 310093:A:2), twice with 3 or more players.
const discardUntilToStaging = (trait: string): Instruction[] => [
  { verb: "DiscardUntil", type: "enemy", trait },
  { verb: "MoveEncounterCard", card: "picked", to: "staging" },
  { verb: "DiscardUntil", type: "enemy", trait, when: MANY_PLAYERS },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: MANY_PLAYERS },
];

const exhaustOr = (id: string, instructions: Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"], requires?: Condition): Instruction =>
  eachPlayer([{ verb: "Choose", who: "actor", options: [{ id: "exhaust", requires: CAN_PICK_READY, instructions: [{ verb: "Pick", pick: MY_READY }, { verb: "Exhaust", target: PICKED }] }, { id, ...(requires ? { requires } : {}), instructions }] }]);

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // Makeshift Raft. The limit; the discard when a player is over it; 2 tokens after a Brigand engaged with you dies; 1 (or 2) off at the end of the round.
  { id: "310085:constant:1", cardCode: RAFT, lines: ["310085:A:1"], timing: "constant", instructions: [{ verb: "BrandywineRaftLimit", traits: ["Item", "Mount"] }, constantFlag("brandywineRaftInPlay", "table")] },
  { id: "310085:forced:1", cardCode: RAFT, lines: ["310085:A:1"], timing: "forced", trigger: "brandywineOverRaft", eventSeat: "you", instructions: discardPicked({ type: "card", control: "you", fell: "brandywineRaftFodder" }) },
  { id: "310085:response:1", cardCode: RAFT, lines: ["310085:A:2"], timing: "response", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", trait: "Brigand" }, eventSeat: "you", limit: "oncePerRound", condition: { kind: "not", condition: { kind: "fromStaging" } }, instructions: [{ verb: "PlaceResourceTokens", amount: 2, on: "self" }] },
  // Two records, one of which holds: the note that a location was explored is read as the Forced effect initiates, since it lapses with the round.
  { id: "310085:forced:2", cardCode: RAFT, lines: ["310085:A:3"], timing: "forced", trigger: "endOfRound", condition: { kind: "fell", is: "brandywineNoneExplored" }, instructions: [removeTokens(1, "controller")] },
  { id: "310085:forced:3", cardCode: RAFT, lines: ["310085:A:3"], timing: "forced", trigger: "endOfRound", condition: { kind: "fell", is: "brandywineActiveExplored" }, instructions: [removeTokens(2, "controller")] },

  // Drogo Baggins. Cancel a River location just revealed; take him back in the refresh phase; 1 damage a round while drowning.
  {
    id: "310086:response:1", cardCode: DROGO, lines: ["310086:A:1"], timing: "response", trigger: "whenRevealedPending", subject: { type: "location", control: "any", trait: "Main Current" }, condition: { kind: "faceUp", side: "A" },
    instructions: [{ verb: "CancelEffect" }, { verb: "BrandywineFlip", to: "B" }, { verb: "BrandywineRiverReturn" }, ...NEXT_RIVER],
  },
  {
    id: "310086:action:1", cardCode: DROGO, lines: ["310086:B:1"], timing: "action", anyPlayer: true,
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Refresh" }, { kind: "faceUp", side: "B" }, CAN_PICK_READY, { kind: "fell", is: "brandywineRaftRoom" }] },
    instructions: [{ verb: "Pick", pick: MY_READY }, { verb: "Exhaust", target: PICKED }, { verb: "BrandywineFlip", to: "A" }],
  },
  // Leaving play loses however he leaves it, destroyed while drowning in the staging area too: the flag is read by the engine's own sweep (core/eliminate.ts). The two records
  // take the ids of the generated ones, which hear only an announced leaving, and replace them (AUTHORED_REPLACES).
  { id: "310086:triggered:1", cardCode: DROGO, lines: ["310086:A:2"], timing: "constant", instructions: [constantFlag("lossOnLeavingPlay")] },
  { id: "310086:triggered:2", cardCode: DROGO, lines: ["310086:B:3"], timing: "constant", instructions: [constantFlag("lossOnLeavingPlay")] },
  { id: "310086:forced:1", cardCode: DROGO, lines: ["310086:B:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "faceUp", side: "B" }, instructions: [{ verb: "DamageCard", amount: 1, target: "self" }] },

  // Sarn Ford: shadow cards cannot be touched by player cards; a removal of raft tokens is damage on a hero.
  // `brandywineRaftBecomesDamage` marks Sarn Ford in play, for the removal verb; what the replacement does is the Forced record on line A:2.
  { id: "310087:constant:1", cardCode: "310087", lines: ["310087:A:1"], timing: "constant", instructions: [constantFlag("shadowCardsImmune", "table"), constantFlag("brandywineRaftBecomesDamage", "table")] },
  { id: "310087:forced:1", cardCode: "310087", lines: ["310087:A:2"], timing: "forced", trigger: "brandywineRaftDamage", instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "DamageCard", amount: { x: true }, target: "picked" }] },

  // Girdley Island Shores.
  { id: "310088:constant:1", cardCode: "310088", lines: ["310088:A:1"], timing: "constant", instructions: [constantFlag("immuneToCardEffects")] },
  {
    id: "310088:response:1", cardCode: "310088", lines: ["310088:A:2"], timing: "response", trigger: "activeExplored", subject: "self",
    instructions: [eachPlayer([{ verb: "Choose", who: "actor", options: [
      { id: "raft", requires: { kind: "canPick", pick: MY_RAFT }, instructions: [{ verb: "Pick", pick: MY_RAFT }, { verb: "PlaceResourceTokens", amount: 2, on: "picked" }] },
      { id: "ally", requires: { kind: "fell", is: "brandywineAllyCanEnter" }, instructions: [{ verb: "PutIntoPlayFromHand", pick: ALLY_IN_HAND, required: true }] },
    ] }])],
  },

  // The River locations.
  { id: "310089:constant:1", cardCode: "310089", lines: ["310089:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -50, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, trait: "Brigand" } }] },
  { id: "310089:whenRevealed:1", cardCode: "310089", lines: ["310089:A:2"], timing: "whenRevealed", instructions: discardUntilToStaging("Brigand") },
  { id: "310090:constant:1", cardCode: "310090", lines: ["310090:A:1"], timing: "constant", condition: ACTIVE, instructions: [constantFlag("currentQuestBattle", "table")] },
  { id: "310090:whenRevealed:1", cardCode: "310090", lines: ["310090:A:2"], timing: "whenRevealed", instructions: [exhaustOr("threat", [{ verb: "RaiseThreat", amount: 5 }])] },
  { id: "310091:whenRevealed:1", cardCode: "310091", lines: ["310091:A:1"], timing: "whenRevealed", instructions: [{ verb: "DiscardRandomFromHand", who: "eachSeat" }] },
  {
    id: "310091:forced:1", cardCode: "310091", lines: ["310091:A:2"], timing: "forced", trigger: "stagingStepBegins",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [
      // In the staging area its Threat is in the total already.
      { id: "threat", instructions: [{ verb: "RaiseStagingThreat", amount: { stat: "threat", of: "self" }, until: "endOfPhase", when: { kind: "not", condition: IN_STAGING } }] },
      { id: "treachery", instructions: [{ verb: "DiscardUntil", type: "treachery" }, { verb: "ResolveWhenRevealed", when: { kind: "matches", card: "picked", pick: { type: "treachery", control: "any" } } }] },
    ] }],
  },
  {
    id: "310092:constant:1", cardCode: "310092", lines: ["310092:A:1"], timing: "constant", condition: ACTIVE,
    instructions: [{ verb: "ModifyStat", stat: "loseSentinel", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }, { verb: "ModifyStat", stat: "loseRanged", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }],
  },
  { id: "310092:whenRevealed:1", cardCode: "310092", lines: ["310092:A:2"], timing: "whenRevealed", instructions: [exhaustOr("damage", [{ verb: "AssignDamage", amount: 3, pick: MY_CHARACTER }])] },
  { id: "310093:constant:1", cardCode: "310093", lines: ["310093:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, trait: "Creature" } }] },
  { id: "310093:whenRevealed:1", cardCode: "310093", lines: ["310093:A:2"], timing: "whenRevealed", instructions: discardUntilToStaging("Creature") },
  { id: "310094:whenRevealed:1", cardCode: "310094", lines: ["310094:A:1"], timing: "whenRevealed", instructions: [{ verb: "RevealEncounter" }, { verb: "RevealEncounter", when: MANY_PLAYERS }] },
  {
    id: "310094:forced:1", cardCode: "310094", lines: ["310094:A:2"], timing: "forced", trigger: "committed", subject: { type: "character", control: "any" },
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "damage", instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }] },
      { id: "willpower", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: -1, until: "endOfPhase", target: "subject" }] },
    ] }],
  },
  { id: "310095:constant:1", cardCode: "310095", lines: ["310095:A:1"], timing: "constant", condition: ACTIVE, instructions: [constantFlag("brandywineCurrentQuestSiege", "table")] },
  {
    id: "310095:whenRevealed:1", cardCode: "310095", lines: ["310095:A:2"], timing: "whenRevealed",
    instructions: [eachPlayer([{ verb: "Pick", pick: { type: "card", control: "you", fell: "brandywineAllyItemMount" } }, { verb: "Discard", target: PICKED }])],
  },
  { id: "310096:whenRevealed:1", cardCode: "310096", lines: ["310096:A:1"], timing: "whenRevealed", instructions: [eachRaft("RemoveResourceTokens", 1)] },
  { id: "310096:forced:1", cardCode: "310096", lines: ["310096:A:2"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Quest" }, instructions: [eachRaft("RemoveResourceTokens", 1)] },

  // The enemies.
  { id: "310097:constant:1", cardCode: "310097", lines: ["310097:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "needsAttackers", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "310097:shadow:1", cardCode: "310097", lines: ["310097:A:2"], timing: "shadow",
    instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, attackingEnemy: true } }, { verb: "Delay", until: "endOfPhase", subject: "picked", instructions: [{ verb: "BrandywineRemoveRaftTokens", amount: 1, when: { kind: "matches", card: "picked", inPlay: true } }] }],
  },
  { id: "310098:constant:1", cardCode: "310098", lines: ["310098:A:1"], timing: "constant", instructions: [constantFlag("brandywineExcessToRaft")] },
  { id: "310098:shadow:1", cardCode: "310098", lines: ["310098:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "brandywineExcessToRaft", amount: 1, until: "endOfAttack", target: "attacker" }] },
  { id: "310099:forced:1", cardCode: "310099", lines: ["310099:A:1"], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "engaged" }, instructions: [removeTokens(1, "controller")] },
  {
    id: "310099:shadow:1", cardCode: "310099", lines: ["310099:A:2"], timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "discard", requires: { kind: "canPick", pick: MY_CHARACTER }, instructions: discardPicked(MY_CHARACTER) as Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"] },
      { id: "raft", requires: canRemove(1), instructions: [{ verb: "BrandywineRemoveRaftTokens", amount: 1 }] },
    ] }],
  },
  { id: "310100:constant:1", cardCode: "310100", lines: ["310100:A:1"], timing: "constant", instructions: [constantFlag("noShadowDealt")] },
  { id: "310100:forced:1", cardCode: "310100", lines: ["310100:A:2"], timing: "forced", trigger: "attackResolved", subject: "self", instructions: [{ verb: "BrandywineAdderDiscard" }] },
  { id: "310101:constant:1", cardCode: "310101", lines: ["310101:A:1"], timing: "constant", instructions: [constantFlag("noShadowDealt")] },
  {
    id: "310101:forced:1", cardCode: "310101", lines: ["310101:A:2"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "phase", is: "Combat" }, limit: "oncePerRound",
    instructions: [{ verb: "Repeat", times: 2, instructions: [{ verb: "ImmediateAttack", shadow: false }] }],
  },
  { id: "310101:shadow:1", cardCode: "310101", lines: ["310101:A:3"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "attacker" }, { verb: "DamageCard", amount: 1, target: "defender" }] },
  { id: "310102:constant:1", cardCode: "310102", lines: ["310102:A:1"], timing: "constant", instructions: [constantFlag("noShadowDealt"), { verb: "Restrict", what: "defend", anyDefender: true }] },
  { id: "310102:constant:2", cardCode: "310102", lines: ["310102:A:2"], timing: "constant", instructions: [constantFlag("brandywineDamageToRaft")] },

  // The locations of the encounter deck and the treacheries.
  { id: "310103:constant:1", cardCode: "310103", lines: ["310103:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travel", location: "310103" }, constantFlag("brandywineNeverActive")] },
  { id: "310103:constant:2", cardCode: "310103", lines: ["310103:A:1"], timing: "constant", condition: IN_STAGING, instructions: [constantFlag("brandywineProgressFirst")] },
  {
    id: "310103:action:1", cardCode: "310103", lines: ["310103:A:2"], timing: "action", anyPlayer: true, condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, CAN_PICK_READY, { kind: "flag", stat: "brandywineNoLocationProgress", holder: "table", is: false }] },
    instructions: [{ verb: "Pick", pick: MY_READY }, { verb: "Exhaust", target: PICKED }, { verb: "PlaceProgressOn", target: "self", amount: { stat: "attack", of: "picked" } }],
  },
  {
    id: "310104:whenRevealed:1", cardCode: "310104", lines: ["310104:A:1"], timing: "whenRevealed",
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [
      { id: "damage", requires: { kind: "canPick", pick: { type: "character", control: "any", committed: true } }, instructions: [{ verb: "Each", pick: { type: "character", control: "any", committed: true }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] },
      { id: "progress", instructions: [{ verb: "ModifyStat", stat: "brandywineNoLocationProgress", amount: 1, until: "endOfRound", target: "table" }] },
    ] }],
  },
  { id: "310104:shadow:1", cardCode: "310104", lines: ["310104:A:2"], timing: "shadow", instructions: [{ verb: "BrandywineChargeRaft" }] },
  {
    id: "310105:whenRevealed:1", cardCode: "310105", lines: ["310105:A:1"], timing: "whenRevealed",
    instructions: [{ verb: "RaiseStagingThreat", amount: 3, until: "endOfPhase" }, { verb: "BrandywineRiverSink" }, ...NEXT_RIVER],
  },
  {
    id: "310105:shadow:1", cardCode: "310105", lines: ["310105:A:2"], timing: "shadow",
    instructions: [{ verb: "Choose", who: "actor", options: [
      { id: "raft", requires: { kind: "fell", is: "brandywineCanRemoveActive" }, instructions: [{ verb: "BrandywineRemoveRaftTokens", amount: { stat: "threat", of: "activeLocation" } }] },
      { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { stat: "threat", of: "activeLocation" }, until: "endOfAttack", target: "attacker" }] },
    ] }],
  },
  {
    id: "310106:whenRevealed:1", cardCode: "310106", lines: ["310106:A:1"], timing: "whenRevealed",
    instructions: [eachPlayer([{ verb: "Choose", who: "actor", options: [
      { id: "raft", requires: canRemove(2), instructions: [{ verb: "BrandywineRemoveRaftTokens", amount: 2 }] },
      { id: "discard", requires: { kind: "canPick", pick: MY_CHARACTER }, instructions: discardPicked(MY_CHARACTER) as Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"] },
    ] }])],
  },
  { id: "310106:shadow:1", cardCode: "310106", lines: ["310106:A:2"], timing: "shadow", instructions: [removeTokens(2), { verb: "Discard", target: { kind: "attacker" } }] },
  { id: "310107:forced:1", cardCode: "310107", lines: ["310107:A:2"], timing: "forced", trigger: "endOfRound", instructions: [eachRaft("RemoveResourceTokens", 2)] },
  { id: "310107:response:1", cardCode: "310107", lines: ["310107:A:3"], timing: "response", trigger: "questDefeated", instructions: [eachPlayer([{ verb: "Pick", pick: MY_RAFT }, { verb: "PlaceResourceTokens", amount: 2, on: "picked" }])] },

  // The quest.
  {
    id: "310108:setup:1", cardCode: "310108", lines: ["310108:A:1"], timing: "setup",
    instructions: [
      { verb: "BrandywineTakeRafts", code: RAFT, tokens: 15 },
      { verb: "TakeControlOfSetAside", code: DROGO },
      { verb: "FormPile", pile: "river", codes: RIVER },
      { verb: "ShufflePile", pile: "river" },
      { verb: "ShuffleEncounterDeck" },
      { verb: "DiscardUntilEnemies", perPlayer: 1, trait: "Brigand", to: "staging" },
    ],
  },
  ...stageRecords("310108", 3),
  {
    id: "310109:whenRevealed:1", cardCode: "310109", lines: ["310109:A:1"], timing: "whenRevealed",
    instructions: [{ verb: "Repeat", times: 2, instructions: [{ verb: "Pick", pick: RAFT_PICK }, { verb: "PlaceResourceTokens", amount: 1, on: "picked" }] }, { verb: "ShuffleEncounterDiscard" }, { verb: "DiscardUntilEnemies", perPlayer: 1, trait: "Brigand", to: "staging" }],
  },
  ...stageRecords("310109", 6),
  {
    id: "310110:whenRevealed:1", cardCode: "310110", lines: ["310110:A:1"], timing: "whenRevealed",
    instructions: [{ verb: "EndPhase" }, { verb: "BrandywineClearForSarnFord" }, { verb: "MakeSetAsideActive", code: "310087" }, { verb: "ShuffleEncounterDiscard" }, { verb: "BrandywineEngageBrigands", trait: "Brigand", count: 3 }],
  },
  { id: "310110:constant:1", cardCode: "310110", lines: ["310110:B:1"], timing: "constant", instructions: [constantFlag("skipPlanning", "table"), constantFlag("skipTravel", "table"), constantFlag("brandywineSkipQuest", "table")] },
  { id: "310110:constant:2", cardCode: "310110", lines: ["310110:B:2"], timing: "constant", instructions: [constantFlag("brandywineReshuffle", "table")] },
  { id: "310110:constant:3", cardCode: "310110", lines: ["310110:B:3"], timing: "constant", condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true }, max: 0 }, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_REPLACES: readonly string[] = ["310086:triggered:1", "310086:triggered:2"];
