import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Journey to the Cross-roads Nightmare (deck 9071, data/printed/nightmare.json). The setup card puts one Southron Warrior for each player into the Harad deck lying under The Cross-roads (the wilderland pile `harad`) and sets the others aside. The deck's Southron enemies
// (Harad) and its Forest locations make the players lose allies and attachments, put enemies facedown under The Black Gate (the harad family) and draw the Harad deck's cards into play.
// Rules: mec112.setup-journey-to-the-cross-roads, mec109.immune-to-player-card-effects, rr.forced, rr.travel, rr.cannot, rr.first-player, rr.effects, rr.engaged, rr.reveal, rr.lasting-effects, rr.shadow-effects (data/rules/entries.json); the readings are in docs/scenarios/the-two-towers/journey-to-the-cross-roads.md, Nightmare, for each reading.
const BLACK_GATE = "144027";
const WARRIOR = "907102";
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const YOUR_NON_OBJECTIVE_ATTACHMENT: PickSpec = { type: "attachment", control: "you", nonObjective: true };
const DEFENDER_DAMAGED: Condition = { kind: "matches", card: "defender", pick: { type: "character", control: "any", damaged: true } };
const KILLED: Condition = { kind: "x", min: 1 };
// A Pick that finds no card leaves the instructions that act on the picked card unresolved (rr.effects).
const CAN_PICK = (pick: PickSpec): Condition => ({ kind: "canPick", pick });
const YOUR_ALLY: PickSpec = { type: "ally", control: "you" };
const READY_CHARACTER_OF_YOURS: PickSpec = { type: "character", control: "you", state: "ready" };
const STAGED_ENEMY: PickSpec = { type: "enemy", control: "any", stagingOnly: true, who: "firstPlayer" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 907101 Journey to the Cross-roads Nightmare (setup card). A:2 Setup: 1 Southron Warrior for each player goes facedown into the Harad deck under The Cross-roads, the others are set aside out of play, and the deck is shuffled (stage 1A's Setup shuffles it again, after this one).
  {
    id: "907101:setup:1",
    cardCode: "907101",
    lines: ["907101:A:2"],
    timing: "setup",
    instructions: [{ verb: "PutCopiesOnPileBottom", pile: "harad", code: WARRIOR, count: { players: true } }, { verb: "SetAsideFromDeck", code: WARRIOR }, { verb: "ShufflePile", pile: "harad" }],
  },

  // 907102 Southron Warrior (Harad; Archery 2 is a keyword). Forced: after it engages a player that player discards an ally they control, their choice (nothing with none). Shadow: +1 Attack, +2 instead if the defending character is damaged.
  { id: "907102:forced:1", cardCode: "907102", lines: ["907102:A:2"], timing: "forced", trigger: "engaged", subject: "self", instructions: [{ verb: "Pick", pick: YOUR_ALLY }, { verb: "DiscardPicked", when: CAN_PICK(YOUR_ALLY) }] },
  {
    id: "907102:shadow:1",
    cardCode: "907102",
    lines: ["907102:A:3"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: { kind: "not", condition: DEFENDER_DAMAGED } },
      { verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: DEFENDER_DAMAGED },
    ],
  },

  // 907103 Southron Rearguard (Harad). It cannot have attachments or be placed under The Black Gate, and its engagement cost is lower by the progress on the current stage (1B). Shadow: the attacking enemy returns to the staging area, so its attack ends.
  { id: "907103:constant:1", cardCode: "907103", lines: ["907103:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotHaveAttachments", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "cannotBePlacedUnder", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "907103:constant:2", cardCode: "907103", lines: ["907103:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: { stat: "progress", of: "questStage", negative: true }, until: "whileSourceInPlay", target: "self" }] },
  { id: "907103:shadow:1", cardCode: "907103", lines: ["907103:A:3"], timing: "shadow", instructions: [{ verb: "ReturnToStaging", target: { kind: "attacker" } }] },

  // 907104 Wooded Glade. While it is the active location every non-objective attachment has a blank text box. Shadow: the defending player discards a non-objective attachment they control, their choice.
  { id: "907104:constant:1", cardCode: "907104", lines: ["907104:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "blankText", entering: true, amount: 1, until: "whileSourceInPlay", holders: { type: "attachment", control: "any", nonObjective: true } }] },
  { id: "907104:shadow:1", cardCode: "907104", lines: ["907104:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: YOUR_NON_OBJECTIVE_ATTACHMENT }, { verb: "DiscardPicked", when: CAN_PICK(YOUR_NON_OBJECTIVE_ATTACHMENT) }] },

  // 907105 Dense Fern-brake. While it is the active location the enemies in the staging area are immune to player card effects. Shadow: the defending player exhausts a ready character they control, their choice.
  { id: "907105:constant:1", cardCode: "907105", lines: ["907105:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", stagingOnly: true } }] },
  { id: "907105:shadow:1", cardCode: "907105", lines: ["907105:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: READY_CHARACTER_OF_YOURS }, { verb: "Exhaust", target: { kind: "picked" }, when: CAN_PICK(READY_CHARACTER_OF_YOURS) }] },

  // 907106 Shadowy Thicket. +2 Threat for each facedown card under The Black Gate, read live. Travel: the first player reveals the top card of the Harad deck and adds it to the staging area (no card left, no travel).
  { id: "907106:constant:1", cardCode: "907106", lines: ["907106:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { facedownUnder: BLACK_GATE, times: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "907106:travel:1", cardCode: "907106", lines: ["907106:A:2"], timing: "travel", instructions: [{ verb: "AddFromPile", pile: "harad", to: "staging", who: "firstPlayer", reveal: true }] },

  // 907107 Blind Wrath. When Revealed: until the end of the round each Harad enemy in the staging area, those that arrive later in the round too, gets +2 Threat and -30 engagement cost and cannot be optionally engaged (rr.lasting-effects).
  // Shadow: the attacking enemy gets +1 Attack; if the attack destroys a character it returns to the staging area after the attack.
  {
    id: "907107:whenRevealed:1",
    cardCode: "907107",
    lines: ["907107:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 2, until: "endOfRound", target: "stagingCards", trait: "Harad" },
      { verb: "ModifyStat", stat: "engagementCost", amount: -30, until: "endOfRound", target: "stagingCards", trait: "Harad" },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "endOfRound", target: "stagingCards", trait: "Harad" },
    ],
  },
  {
    id: "907107:shadow:1",
    cardCode: "907107",
    lines: ["907107:A:2"],
    timing: "shadow",
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: KILLED }] }],
  },

  // 907108 Ware! Ware! (Peril, Surge). When Revealed: the revealing player chooses to place this card facedown under The Black Gate, or to put the top card of the Harad deck into play engaged with them (not revealed; an option only while the deck holds one).
  // Shadow: the first player chooses an enemy in the staging area (rr.first-player: the card names no chooser); the defending player engages it and it is dealt a shadow card.
  {
    id: "907108:whenRevealed:1",
    cardCode: "907108",
    lines: ["907108:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "place", instructions: [{ verb: "PlaceFacedownUnder", code: BLACK_GATE, target: "self" }] },
          { id: "engage", requires: { kind: "pileHas", pile: "harad", min: 1 }, instructions: [{ verb: "AddFromPile", pile: "harad", to: "engaged" }] },
        ],
      },
    ],
  },
  {
    id: "907108:shadow:1",
    cardCode: "907108",
    lines: ["907108:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: STAGED_ENEMY }, { verb: "Engage", target: "picked", when: CAN_PICK(STAGED_ENEMY) }, { verb: "DealShadowTo", target: "picked", when: CAN_PICK(STAGED_ENEMY) }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
