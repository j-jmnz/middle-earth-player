// Records for Fangs in the Dark (fell-summer cycle part 5, no campaign card), from the scan ledger (data/printed/fell-summer.json). Readings: docs/scenarios/fell-summer/fangs-in-the-dark.md.
// Templates write 309052:A:3, 309060:B:1 and 309065:A:3. Rules: alep.bree-landers-deck, alep.bree-landers-player, alep.previous-player, alep.last-gasp, mec108.time-x, rr.travel (data/rules/entries.json).
import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

const JACK = "Wolfsbane Jack";
const TRAIL = "309059";
const WOLF: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Wolf" };
const OWN_CHARACTER: PickSpec = { type: "character", control: "you" };
const EXHAUST_ONE = [{ verb: "Pick", pick: { ...OWN_CHARACTER, state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }] satisfies Instruction[];
const BREE_SEAT: Instruction[] = [{ verb: "FangsPickSeat", which: "breeLanders" }, { verb: "ActAs", who: "pickedPlayer" }];
const HIGHEST_STAGED: Instruction = { verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true, highestAttack: true, who: "firstPlayer" } };
const RANGER_DEFENDS: Condition = { kind: "matches", card: "defender", pick: { type: "character", control: "any", trait: "Ranger" } };
const NO_PROGRESS: Condition = { kind: "questProgressNoted", is: false };
const DECK_HAS_CARDS: Condition = { kind: "fell", is: "fangsBreeDeckHasCards" };
const SEAT_PICKED: Condition = { kind: "fell", is: "fangsSeatPicked" };
const WHOLE_PHASE: Condition = { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "flag", stat: "fangsPresentAtQuest", holder: "self" }, NO_PROGRESS] };

// "If this stage was in play for the entire phase": the stage notes itself as the quest phase begins.
const notedAtQuest = (code: string, line: string, n: number): Effect => ({
  id: `${code}:forced:${n}`, cardCode: code, lines: [line], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Quest" },
  instructions: [{ verb: "ModifyStat", stat: "fangsPresentAtQuest", amount: 1, until: "endOfRound" }],
});

// "Raise each player's threat by 1 for each enemy in the staging area" (309071:B:2, 309072:B:2).
const threatPerStagedEnemy = (code: string, n: number): Effect => ({
  id: `${code}:forced:${n}`, cardCode: code, lines: [`${code}:B:2`], timing: "forced", trigger: "endOfRound",
  instructions: [{ verb: "RaiseThreat", amount: { count: { type: "enemy", control: "any", stagingOnly: true } }, who: "eachSeat" }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 309051 Bree-landers. The seat itself holds these rules (families/fellsummer/fangs/seat.ts); a card of the deck is `temporary` (deal.ts).
  { id: "309051:constant:1", cardCode: "309051", lines: ["309051:A:1", "309051:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "fangsBreeLanders", amount: 1, until: "whileSourceInPlay" }] },

  // 309052 Wolfsbane Jack.
  { id: "309052:response:1", cardCode: "309052", lines: ["309052:A:1"], timing: "response", trigger: "beginningOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, DECK_HAS_CARDS] }, instructions: [{ verb: "FangsRevealBree", look: 2 }] },
  { id: "309052:action:1", cardCode: "309052", lines: ["309052:A:2"], timing: "action", limit: "oncePerPhase", cost: { kind: "resources", amount: 1, from: "self" }, condition: { kind: "matches", card: "self", pick: { type: "hero", control: "any", state: "exhausted" } }, instructions: [{ verb: "Ready", target: "self" }] },

  // 309053 to 309058: the Bree-landers cards.
  { id: "309053:response:1", cardCode: "309053", lines: ["309053:A:1"], timing: "response", trigger: "committed", subject: "self", condition: { kind: "canPick", pick: { type: "location", control: "any", staging: true } }, instructions: [{ verb: "Pick", pick: { type: "location", control: "any", staging: true } }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }] },
  { id: "309054:response:1", cardCode: "309054", lines: ["309054:A:2"], timing: "response", trigger: "attacked", subject: "self", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "DamageCard", amount: 1 }] },
  { id: "309054:response:2", cardCode: "309054", lines: ["309054:A:2"], timing: "response", trigger: "defended", subject: "self", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "DamageCard", amount: 1 }] },
  { id: "309055:response:1", cardCode: "309055", lines: ["309055:A:2"], timing: "response", trigger: "shadowEffectResolved", subject: { type: "enemy", control: "any" }, condition: { kind: "matches", card: "self", pick: { type: "character", control: "any", defending: true } }, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfAttack" }] },
  { id: "309056:action:1", cardCode: "309056", lines: ["309056:A:1"], timing: "action", cost: { kind: "exhaustSelf" }, condition: { kind: "canPick", pick: { type: "character", control: "any", damaged: true } }, instructions: [{ verb: "Pick", pick: { type: "character", control: "any", damaged: true } }, { verb: "Heal", amount: 2, target: "picked" }] },
  { id: "309057:forced:1", cardCode: "309057", lines: ["309057:A:2"], timing: "forced", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "AttachSelfToNamed", name: JACK }] },
  { id: "309057:constant:1", cardCode: "309057", lines: ["309057:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "sentinel", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "309057:response:1", cardCode: "309057", lines: ["309057:A:3"], timing: "response", trigger: "attackDestroyed", subject: "host", condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Creature" } }, instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "LowerThreat", amount: 1, who: "actor" }] },
  { id: "309058:forced:1", cardCode: "309058", lines: ["309058:A:2"], timing: "forced", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "AttachSelfToNamed", name: JACK }] },
  { id: "309058:constant:1", cardCode: "309058", lines: ["309058:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "host" }, { verb: "ModifyStat", stat: "ranged", amount: 1, until: "whileSourceInPlay", target: "host" }] },
  { id: "309058:forced:2", cardCode: "309058", lines: ["309058:A:3"], timing: "forced", trigger: "damageDealt", subject: "host", condition: { kind: "all", conditions: [{ kind: "undefended" }, { kind: "matches", card: "other", pick: { type: "enemy", control: "any" } }] }, instructions: [{ verb: "CancelDamage", amount: 1 }] },

  // 309059 Follow the Trail. Its counters are the Setup's (309071:A:1).
  { id: "309059:constant:1", cardCode: TRAIL, lines: ["309059:A:1"], timing: "constant", instructions: [{ verb: "Time", amount: 3 }] },
  { id: "309059:forced:1", cardCode: TRAIL, lines: ["309059:A:2"], timing: "forced", trigger: "lastTimeCounterRemoved", subject: "self", unblankable: true, instructions: [{ verb: "LoseGame", reason: "The last time counter was removed from Follow the Trail" }] },

  // 309060 Girdley Island, and Orc-eyes on side B.
  { id: "309060:forced:1", cardCode: "309060", lines: ["309060:A:2"], timing: "forced", trigger: "activeExplored", subject: "self", instructions: [{ verb: "FangsTurnOver" }] },
  { id: "309060:whenRevealed:1", cardCode: "309060", lines: ["309060:B:2"], timing: "whenRevealed", instructions: [...BREE_SEAT, { verb: "AttackFromStaging", target: "self" }] },
  { id: "309060:forced:2", cardCode: "309060", lines: ["309060:B:3"], timing: "forced", trigger: "attackResolved", subject: "self", condition: { kind: "shadowBlank" }, instructions: [{ verb: "ImmediateAttack", shadow: false }] },

  // 309061 Pack Matriarch.
  {
    id: "309061:constant:1", cardCode: "309061", lines: ["309061:A:1"], timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "toughness", amount: { count: WOLF }, until: "whileSourceInPlay" }, { verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay" }],
  },
  { id: "309061:forced:1", cardCode: "309061", lines: ["309061:A:2"], timing: "forced", trigger: "lastGasp", subject: { ...WOLF, other: true }, instructions: [{ verb: "Pick", pick: OWN_CHARACTER }, { verb: "DamageCard", amount: 1 }] },

  // 309062 Stalking Wolf.
  { id: "309062:forced:1", cardCode: "309062", lines: ["309062:A:1"], timing: "forced", trigger: "engaged", subject: "self", instructions: EXHAUST_ONE },
  { id: "309062:shadow:1", cardCode: "309062", lines: ["309062:A:2"], timing: "shadow", instructions: EXHAUST_ONE },

  // 309063 Ancient Dwarven Post.
  { id: "309063:response:1", cardCode: "309063", lines: ["309063:A:1"], timing: "response", trigger: "activeExplored", subject: "self", condition: DECK_HAS_CARDS, instructions: [{ verb: "FangsRevealBree", look: 1 }] },
  { id: "309063:shadow:1", cardCode: "309063", lines: ["309063:A:2"], timing: "shadow", instructions: [{ verb: "Ready", target: "defender", when: RANGER_DEFENDS }] },

  // 309064 Bone-white Cliffs.
  { id: "309064:constant:1", cardCode: "309064", lines: ["309064:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { fell: "fangsBreeAllies" }, until: "whileSourceInPlay" }] },
  { id: "309064:travel:1", cardCode: "309064", lines: ["309064:A:2"], timing: "travel", instructions: [{ verb: "FangsSpendFromJack", amount: 2 }] },
  { id: "309064:shadow:1", cardCode: "309064", lines: ["309064:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: RANGER_DEFENDS }] },

  // 309065 Hunting Grounds.
  {
    id: "309065:constant:1", cardCode: "309065", lines: ["309065:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" },
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: WOLF, doesNotStack: true }, { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: WOLF, doesNotStack: true }],
  },
  { id: "309065:travel:1", cardCode: "309065", lines: ["309065:A:2"], timing: "travel", instructions: [...BREE_SEAT, { verb: "PickDiscardTop", types: ["enemy"], trait: "Wolf" }, { verb: "MoveEncounterCard", to: "engaged" }] },

  // 309066 to 309070: treacheries.
  {
    id: "309066:whenRevealed:1", cardCode: "309066", lines: ["309066:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "FangsEngagePrevious", trait: "Wolf" },
      // No player is picked when every one is engaged with an enemy: nobody searches then, and nothing is shuffled.
      { verb: "FangsPickSeat", which: "unengaged" },
      { verb: "ActAs", who: "pickedPlayer", when: SEAT_PICKED },
      { verb: "SearchMove", type: "enemy", to: "engaged", when: SEAT_PICKED },
      { verb: "ShuffleEncounterDeck", when: SEAT_PICKED },
    ],
  },
  {
    id: "309067:whenRevealed:1", cardCode: "309067", lines: ["309067:A:2"], timing: "whenRevealed",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Each", pick: { ...OWN_CHARACTER, state: "ready" }, upTo: 99, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] }] },
      { verb: "ModifyStat", stat: "moreStagingThreat", amount: { mostPerPlayer: { ...OWN_CHARACTER, state: "ready" } }, until: "endOfPhase", target: "table" },
    ],
  },
  { id: "309068:whenRevealed:1", cardCode: "309068", lines: ["309068:A:1"], timing: "whenRevealed", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "AssignDamage", amount: { count: { type: "character", control: "any", state: "exhausted" } }, pick: { type: "character", control: "any" } }] },
  { id: "309068:shadow:1", cardCode: "309068", lines: ["309068:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },
  {
    id: "309069:whenRevealed:1", cardCode: "309069", lines: ["309069:A:2"], timing: "whenRevealed",
    instructions: [
      ...BREE_SEAT,
      HIGHEST_STAGED,
      { verb: "AttackFromStaging" },
      { verb: "SearchMove", code: "309062", to: "engaged", when: { kind: "noneReturned" } },
      { verb: "ShuffleEncounterDeck", when: { kind: "noneReturned" } },
    ],
  },
  { id: "309070:constant:1", cardCode: "309070", lines: ["309070:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "309070:forced:1", cardCode: "309070", lines: ["309070:A:1"], timing: "forced", trigger: "engaged", eventSeat: "you",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "not", condition: { kind: "handSize", max: 0, actor: true } }, instructions: [{ verb: "DiscardFromHand", amount: 1 }] }, { id: "damage", instructions: [{ verb: "DamageCard", amount: 1, target: "host" }] }] }],
  },
  { id: "309070:whenRevealed:1", cardCode: "309070", lines: ["309070:A:2"], timing: "whenRevealed", instructions: [{ verb: "ActAs", who: "firstPlayer" }, { verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "AttachSelfToPicked", unlimited: true }] },

  // 309071: stage 1, The Hunt Begins.
  {
    id: "309071:setup:1", cardCode: "309071", lines: ["309071:A:1"], timing: "setup",
    instructions: [
      { verb: "FangsBreeDeck" },
      { verb: "AddTimeCounters", code: TRAIL },
      { verb: "ModifyStat", stat: "noteQuestProgress", amount: 1, until: "endOfGame", target: "table" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchToStaging", code: "309062" }] },
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  { id: "309071:forced:1", cardCode: "309071", lines: ["309071:B:1"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, NO_PROGRESS] }, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [...EXHAUST_ONE, { verb: "DamageCard", amount: 1 }] }] },
  threatPerStagedEnemy("309071", 2),

  // 309072: stage 2, Thrown to the Wolves.
  {
    id: "309072:whenRevealed:1", cardCode: "309072", lines: ["309072:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "AddTimeCounters", code: TRAIL, amount: 4 },
      { verb: "ShuffleEncounterDiscard" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DiscardUntil", type: "enemy" }, { verb: "MoveEncounterCard", to: "staging" }] },
    ],
  },
  notedAtQuest("309072", "309072:B:1", 1),
  { id: "309072:forced:2", cardCode: "309072", lines: ["309072:B:1"], timing: "forced", trigger: "endOfPhase", condition: WHOLE_PHASE, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: { type: "ally", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }] }] },
  threatPerStagedEnemy("309072", 3),

  // 309073: stage 3, Caught in the Trap.
  {
    id: "309073:whenRevealed:1", cardCode: "309073", lines: ["309073:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "AddTimeCounters", code: TRAIL, amount: 3 },
      // A discard is not a defeat or an exploring, so an Ancient Dwarven Post goes to the discard pile, not to the victory display (rr.victory).
      { verb: "MoveEncounterCard", card: "activeLocation", to: "discard" },
      { verb: "MakeSetAsideActive", code: "309060" },
      { verb: "AddSetAsideToStaging", code: "309061" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "FangsSearchHighestAttack", when: { kind: "not", condition: { kind: "firstPlayer" } } }] },
      { verb: "ShuffleEncounterDeck" },
      ...BREE_SEAT,
      HIGHEST_STAGED,
      { verb: "AttackFromStaging" },
    ],
  },
  { id: "309073:constant:1", cardCode: "309073", lines: ["309073:B:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travel", exceptTitle: "Girdley Island" }, { verb: "ModifyStat", stat: "cannotBecomeActive", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  notedAtQuest("309073", "309073:B:2", 1),
  { id: "309073:forced:2", cardCode: "309073", lines: ["309073:B:2"], timing: "forced", trigger: "endOfPhase", condition: WHOLE_PHASE, instructions: [{ verb: "Pick", pick: { type: "objective", control: "any", staging: true, names: ["Follow the Trail"] } }, { verb: "RemoveTimeCounters", target: "picked", amount: 1 }] },
  { id: "309073:constant:2", cardCode: "309073", lines: ["309073:B:3"], timing: "constant", condition: { kind: "all", conditions: [{ kind: "inVictory", code: "309061", is: true }, { kind: "inVictory", code: "309060~back", is: true }] }, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
