import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// Into Ithilien Nightmare (deck 9020, data/printed/nightmare.json). The setup card sets the two Mûmak Elite aside and adds one to the staging area when stage 2A and when stage 4A is revealed. The cards give the Harad enemies and the Forest locations more archery, more
// Threat and more Defense, and let the quest's Battle and Siege keywords change what they do (Haradrim Marksman, Cormallen Fields, Savage Fray). The readings are in docs/scenarios/against-the-shadow/into-ithilien.md (Nightmare).
// Rules: hon.battle, hon.siege, hon.archery, rr.current-quest, rr.gains, rr.set-aside, rr.setup, rr.staging, rr.travel, rr.shadow-effects, rr.damage, rr.lasting-effects, rr.surge (data/rules/entries.json).
const MUMAK = "902002";
const BATTLE: Condition = { kind: "questKeyword", keyword: "battle", is: true };
const SIEGE: Condition = { kind: "questKeyword", keyword: "siege", is: true };
const NO_BATTLE: Condition = { kind: "questKeyword", keyword: "battle", is: false };
const NO_SIEGE: Condition = { kind: "questKeyword", keyword: "siege", is: false };
// "No keyword" on the current quest card, as the scenario's own records read it (05027:A:2): no printed keyword (Archery X, ...), no Battle and no Siege.
const QUEST_HAS_NO_KEYWORD: Condition = { kind: "all", conditions: [{ kind: "questKeywords", is: false }, NO_BATTLE, NO_SIEGE] };
const HARAD_STAGED: PickSpec = { type: "enemy", control: "any", stagingOnly: true, trait: "Harad" };
const HARAD_ENGAGED: PickSpec = { type: "enemy", control: "any", trait: "Harad" };
const ATTACKER_HARAD: Condition = { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", staging: true, trait: "Harad" } };
const RANGER_OBJECTIVE: PickSpec = { type: "objective", control: "any", trait: "Ranger" };
const OTHER_QUEST_STAGE = ["Southron Counter-attack", "Approaching Cair Andros"];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 902001 Into Ithilien Nightmare (setup card). A:2 Setup: both Mûmak Elite are set aside. A:3: when stage 2A and when stage 4A is revealed one set-aside copy joins the staging area (not revealed). A bypassed stage is never revealed.
  { id: "902001:setup:1", cardCode: "902001", lines: ["902001:A:2"], timing: "setup", instructions: [{ verb: "SetAsideFromDeck", code: MUMAK }] },
  {
    id: "902001:forced:1",
    cardCode: "902001",
    lines: ["902001:A:3"],
    timing: "forced",
    trigger: "stageRevealed",
    condition: { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: OTHER_QUEST_STAGE } },
    instructions: [{ verb: "AddSetAsideToStaging", code: MUMAK }],
  },

  // 902002 Mûmak Elite. A:1 and A:2: no attachment can be attached to it; Archery X, X the players in the game. A:3: it takes at most 3 damage each round, from any source.
  {
    id: "902002:constant:1",
    cardCode: "902002",
    lines: ["902002:A:1", "902002:A:2"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "archeryPlayers", amount: 1, until: "whileSourceInPlay" }],
  },
  { id: "902002:constant:2", cardCode: "902002", lines: ["902002:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: 3, until: "whileSourceInPlay", target: "self" }] },

  // 902003 Haradrim Marksman. A:1: while the current quest has Battle: +2 Threat and Archery 2. A:2: while it has Siege: +2 Attack, and no ally can be declared as a defender against it. A gained keyword counts (stage 4's Siege, Savage Fray).
  {
    id: "902003:constant:1",
    cardCode: "902003",
    lines: ["902003:A:1"],
    timing: "constant",
    condition: BATTLE,
    instructions: [{ verb: "ModifyStat", stat: "threat", amount: 2, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "archery", amount: 2, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "902003:constant:2",
    cardCode: "902003",
    lines: ["902003:A:2"],
    timing: "constant",
    condition: SIEGE,
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "alliesCannotDefend", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },

  // 902004 Haradrim Captain. A:1: each Harad enemy in the staging area (itself included) gains Archery 1. A:2: each engaged Harad enemy gets +1 Defense. A:3 (Shadow): +1 Attack, or +3 when the attacking enemy is a Harad enemy.
  { id: "902004:constant:1", cardCode: "902004", lines: ["902004:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archery", amount: 1, until: "whileSourceInPlay", holders: HARAD_STAGED }] },
  { id: "902004:constant:2", cardCode: "902004", lines: ["902004:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: HARAD_ENGAGED }] },
  {
    id: "902004:shadow:1",
    cardCode: "902004",
    lines: ["902004:A:3"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: { kind: "not", condition: ATTACKER_HARAD } },
      { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker", when: ATTACKER_HARAD },
    ],
  },

  // 902005 Ithilien Overlook (Archery 2 is a keyword). A:2: while it is in play (staging area or active location) archery damage assigned to a character goes on that character until it is destroyed or no damage is left.
  { id: "902005:constant:1", cardCode: "902005", lines: ["902005:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archeryFocus", amount: 1, until: "whileSourceInPlay", target: "table" }] },

  // 902006 Dense Thickets. A:1: while it is in the staging area every Forest location in play (itself included) gets +1 Threat. A:2 (Shadow): the damage beyond the remaining hit points of the character this attack damages goes to a Ranger objective in play.
  {
    id: "902006:constant:1",
    cardCode: "902006",
    lines: ["902006:A:1"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "staging" },
    instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", staging: true, trait: "Forest" } }],
  },
  { id: "902006:shadow:1", cardCode: "902006", lines: ["902006:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: RANGER_OBJECTIVE, when: { kind: "canPick", pick: RANGER_OBJECTIVE } }, { verb: "ExcessToRanger" }] },

  // 902007 Cormallen Fields. A:1: +2 Threat while the current quest has Battle. A:2: while the current quest has Siege and the location is in the staging area, the players who face the option to travel must travel here.
  { id: "902007:constant:1", cardCode: "902007", lines: ["902007:A:1"], timing: "constant", condition: BATTLE, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 2, until: "whileSourceInPlay", target: "self" }] },
  { id: "902007:constant:2", cardCode: "902007", lines: ["902007:A:2"], timing: "constant", condition: { kind: "all", conditions: [SIEGE, { kind: "sourceIn", zone: "staging" }] }, instructions: [{ verb: "Restrict", what: "travelOnly" }] },

  // 902008 Obsidian Arrows. A:1: the current quest gains Archery 2 until the end of the round, then the first player assigns the whole archery total to characters in play, one damage at a time, as at the start of the combat phase (the Hard Hit of the Easterling Guard, 22127:A:2).
  {
    id: "902008:whenRevealed:1",
    cardCode: "902008",
    lines: ["902008:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "archery", amount: 2, until: "endOfRound", target: "currentQuest" },
      { verb: "AssignDamage", amount: { archeryTotal: "exceptSource" }, pick: { type: "character", control: "any", who: "firstPlayer" } },
    ],
  },
  // A:2 (Shadow): +X Attack, X the archery the attacking enemy has (its keyword and what it gained).
  { id: "902008:shadow:1", cardCode: "902008", lines: ["902008:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { archeryOf: { type: "enemy", control: "any", attackingEnemy: true } }, until: "endOfAttack", target: "attacker" }] },

  // 902009 Savage Fray (Doomed 2 is a keyword). A:2: with a current quest that has Siege, it has Battle and not Siege until the end of the round; with Battle, Siege and not Battle (the choice has one legal option, which runs without asking). With no keyword on the quest, Savage Fray gains surge.
  {
    id: "902009:whenRevealed:1",
    cardCode: "902009",
    lines: ["902009:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "battle", requires: { kind: "all", conditions: [SIEGE, NO_BATTLE] }, instructions: SWITCH("battle", "losesSiege") },
          { id: "siege", requires: { kind: "all", conditions: [BATTLE, NO_SIEGE] }, instructions: SWITCH("siege", "losesBattle") },
        ],
      },
      { verb: "GainSurge", when: QUEST_HAS_NO_KEYWORD },
    ],
  },
];

// The current quest gains `gain` and loses the other keyword until the end of the round.
function SWITCH(gain: "battle" | "siege", loses: "losesSiege" | "losesBattle") {
  return [
    { verb: "ModifyStat" as const, stat: gain, amount: 1, until: "endOfRound" as const, target: "currentQuest" as const },
    { verb: "ModifyStat" as const, stat: loses, amount: 1, until: "endOfRound" as const, target: "currentQuest" as const },
  ];
}

export const AUTHORED_REPLACES: readonly string[] = [];
