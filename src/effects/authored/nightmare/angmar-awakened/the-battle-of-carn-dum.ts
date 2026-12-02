import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Battle of Carn Dûm Nightmare (deck 9044, data/printed/nightmare.json). The setup card's lines are the reminder and the recipe (inert; its Siege keyword reminder is hon.siege, which Protect the Flanks' own keyword carries). The cards deal shadow cards to the enemies in the staging area and read them,
// with the vocabulary of ../../angmar-awakened/the-battle-of-carn-dum.ts and the nightmare family (src/rules/families/nightmare/angmar.ts).
// Rules: mec108.thaurdir, mec108.battle, mec108.side-quests-in-play, rr.shadow-effects, rr.step-6-2, rr.step-6-4a, rr.forced, rr.first-player, rr.cancel, rr.immune, rr.travel, rr.cost, rr.then, rr.explored, rr.response, rr.attachment-cards, rr.lasting-effects, faq.enemy-attacks-outside-combat,
// faq.lasting-effects (data/rules/entries.json); the readings are in docs/scenarios/angmar-awakened/the-battle-of-carn-dum.md (Nightmare).
const THAURDIR = "Thaurdir";
const THAURDIR_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: [THAURDIR] };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ATTACHED: Condition = { kind: "sourceIn", zone: "attached" };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// "If there are 3 shadow cards dealt to" the source (exactly 3, checked as each is dealt).
const EXACTLY_THREE_ON_SELF: Condition = { kind: "all", conditions: [{ kind: "less", left: 2, right: { stat: "shadowCards", of: "self" } }, { kind: "less", left: { stat: "shadowCards", of: "self" }, right: 4 }] };
const DEAL_SELF: Instruction = { verb: "DealShadowInPlay", target: "self" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904402 Orc Wight. A:1: after it enters play (revealed, put into play or added by a search) it is dealt 2 shadow cards. A:2 (Shadow): with another shadow card dealt to the attacker (this one is not counted) it returns to the staging area once the attack ends.
  { id: "904402:forced:1", cardCode: "904402", lines: ["904402:A:1"], timing: "forced", trigger: "encounterEnteredPlay", subject: "self", instructions: [DEAL_SELF, DEAL_SELF] },
  { id: "904402:forced:2", cardCode: "904402", lines: ["904402:A:1"], timing: "forced", trigger: "searchedIntoPlay", subject: "self", instructions: [DEAL_SELF, DEAL_SELF] },
  {
    id: "904402:shadow:1",
    cardCode: "904402",
    lines: ["904402:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }], when: { kind: "less", left: 1, right: { stat: "shadowCards", of: "attacker" } } }],
  },

  // 904403 Thaurdir's Elite. A:1: when exactly 3 shadow cards are dealt to it they are all discarded and each player discards an ally he controls. A:2 (Shadow): the defending player either raises his threat by 4 or discards an ally he controls.
  {
    id: "904403:forced:1",
    cardCode: "904403",
    lines: ["904403:A:1"],
    timing: "forced",
    trigger: "shadowDealtTo",
    subject: "self",
    condition: EXACTLY_THREE_ON_SELF,
    instructions: [{ verb: "DiscardShadowOf", target: "self", all: true }, EACH_PLAYER([{ verb: "Pick", pick: MY_ALLY, when: { kind: "canPick", pick: MY_ALLY } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: MY_ALLY } }])],
  },
  {
    id: "904403:shadow:1",
    cardCode: "904403",
    lines: ["904403:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 4, who: "actor" }] },
          { id: "ally", requires: { kind: "canPick", pick: MY_ALLY }, instructions: [{ verb: "Pick", pick: MY_ALLY }, { verb: "DiscardPicked" }] },
        ],
      },
    ],
  },

  // 904404 Stronghold Tower. A:1: while it is in the staging area no shadow effect can be canceled. A:2 (Travel): each player deals 2 damage to a character he controls.
  { id: "904404:constant:1", cardCode: "904404", lines: ["904404:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "allShadowsUncancelable", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "904404:travel:1", cardCode: "904404", lines: ["904404:A:2"], timing: "travel", instructions: [{ verb: "AssignDamage", amount: 2, pick: MY_CHARACTER, single: true, who: "eachSeat" }] },

  // 904405 Gates of Carn Dûm. A:1: when it is explored it is dealt, as a shadow card, to the enemy in the staging area with the lowest engagement cost as it is now (the first player chooses among a tie); with no enemy there it stays in the discard pile. A:2 (Shadow): +1 Attack and no damage, both until the end of the round (one duration word closes the sentence; docs/scenarios/angmar-awakened/the-battle-of-carn-dum.md, Nightmare).
  {
    id: "904405:forced:1",
    cardCode: "904405",
    lines: ["904405:A:1"],
    timing: "forced",
    trigger: "locationExplored",
    subject: "self",
    instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true, lowestEngagementCost: true, who: "firstPlayer" } }, { verb: "DealSourceAsShadow" }],
  },
  { id: "904405:shadow:1", cardCode: "904405", lines: ["904405:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfRound", target: "attacker" }, { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker" }] },

  // 904406 Death and Decay. When Revealed: each player discards the top 3 cards of his deck, then each player discards each attachment he controls with the title of a card in his discard pile; with no attachment discarded by it, it gains surge.
  {
    id: "904406:whenRevealed:1",
    cardCode: "904406",
    lines: ["904406:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "DiscardFromDeck", amount: 3 }]),
      EACH_PLAYER([{ verb: "DiscardEach", pick: { type: "attachment", control: "you", copyInDiscard: true } }]),
      { verb: "GainSurge", when: { kind: "noneDiscarded", fromPlay: true } },
    ],
  },

  // 904407 Howling of Wargs. When Revealed: the first player either deals 1 shadow card to each enemy in the staging area or searches the encounter deck and discard pile for a side quest and adds it to the staging area (the deck is shuffled after a search).
  // Shadow: 1 shadow card is dealt to each enemy engaged with the defending player that has not attacked this phase (the attacker has).
  {
    id: "904407:whenRevealed:1",
    cardCode: "904407",
    lines: ["904407:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "shadows", requires: { kind: "canPick", pick: { type: "enemy", control: "any", stagingOnly: true } }, instructions: [{ verb: "DealShadowInPlay", scope: "staging" }] },
          { id: "search", requires: { kind: "searchable", type: "encounter-side-quest" }, instructions: [{ verb: "SearchMove", type: "encounter-side-quest", to: "staging" }, { verb: "ShuffleEncounterDeck" }] },
        ],
      },
    ],
  },
  { id: "904407:shadow:1", cardCode: "904407", lines: ["904407:A:2"], timing: "shadow", instructions: [{ verb: "DealShadowInPlay", scope: "engaged", notAttacked: true }] },

  // 904408 Black Mare. A:1 (When Revealed): it attaches to Thaurdir, though he prints "Cannot have attachments" (the card's own order wins: docs/scenarios/angmar-awakened/deadmens-dike.md, reading 1; a Mount attachment); while attached it gives him +3 hit points, stays on him when he flips, and each time he flips
  // each player raises his threat by 1. A:2 (Shadow): it attaches to Thaurdir, whoever attacked.
  { id: "904408:whenRevealed:1", cardCode: "904408", lines: ["904408:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachCard", to: "named", name: THAURDIR }] },
  { id: "904408:constant:1", cardCode: "904408", lines: ["904408:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Mount" }] },
  { id: "904408:constant:2", cardCode: "904408", lines: ["904408:A:1"], timing: "constant", condition: ATTACHED, instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: 3, until: "whileSourceInPlay", target: "host" }] },
  { id: "904408:forced:1", cardCode: "904408", lines: ["904408:A:1"], timing: "forced", trigger: "flippedOver", subject: "host", condition: ATTACHED, instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },
  { id: "904408:shadow:1", cardCode: "904408", lines: ["904408:A:2"], timing: "shadow", instructions: [{ verb: "AttachCard", to: "named", name: THAURDIR }] },

  // 904409 Protect the Flanks (side quest; Siege is a keyword). Forced: at the end of the combat phase, while it is in the staging area, the first player assigns X damage among the characters in play, X the shadow cards dealt to enemies in the staging area.
  {
    id: "904409:forced:1",
    cardCode: "904409",
    lines: ["904409:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, IN_STAGING] },
    instructions: [{ verb: "AssignDamage", amount: { shadowCardsStaged: true }, pick: { type: "character", control: "any" } }],
  },

  // 904410 Rally the Fighters (side quest; Surge is a keyword). A:2: while it is in the staging area every shadow card is immune to player card effects. A:3 (Response): after it is defeated 1 shadow card is discarded from each enemy in play.
  { id: "904410:constant:1", cardCode: "904410", lines: ["904410:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "shadowCardsImmune", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "904410:response:1",
    cardCode: "904410",
    lines: ["904410:A:3"],
    timing: "response",
    trigger: "questDefeated",
    subject: "self",
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true, hasShadow: true } },
    instructions: [{ verb: "Each", pick: { type: "enemy", control: "any", staging: true, hasShadow: true }, instructions: [{ verb: "DiscardShadowOf", target: "picked" }] }],
  },

  // 904411 Sever the Head (side quest; Battle is a keyword). While it is in the staging area Thaurdir gets +2 Threat and +2 Attack and takes no damage.
  {
    id: "904411:constant:1",
    cardCode: "904411",
    lines: ["904411:A:2"],
    timing: "constant",
    condition: IN_STAGING,
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 2, until: "whileSourceInPlay", holders: THAURDIR_ENEMY },
      { verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", holders: THAURDIR_ENEMY },
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: THAURDIR_ENEMY },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
