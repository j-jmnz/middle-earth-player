import type { Condition, Effect, Instruction, PickSpec } from "../../../../catalog/boundary.ts";

// The Treachery of Rhudaur Nightmare (deck 9043, data/printed/nightmare.json). The setup card sets the three one-title sets (Apostate of Angmar, Secret Antechamber and Life Drain, 904307 to 904309) aside by the scenario's `encounterDeck2` pile (the record of its Setup line adds nothing), and once stage 2B is
// revealed shuffles the set of each side quest that was not defeated back into the encounter deck with the discard pile. The cards use the vocabulary of ../../angmar-awakened/the-treachery-of-rhudaur.ts and the nightmare family (src/rules/families/nightmare/angmar.ts).
// Rules: mec108.time-x, mec108.side-quests-in-play, mec108.thaurdir, rr.forced, rr.first-player, rr.defending-player, rr.then, rr.effects, rr.cannot, rr.attachment-cards, rr.shadow-effects, rr.printed, rr.running-out-of-cards, rr.step-6-4-2, faq.additional-attacks (data/rules/entries.json);
// the readings are in docs/scenarios/angmar-awakened/the-treachery-of-rhudaur.md (Nightmare).
const THAURDIR = "Thaurdir";
const LIFE_DRAIN = "904309";
const STAGE_2: Condition = { kind: "matches", card: "subject", pick: { type: "card", control: "any", names: ["Thaurdir's Pursuit"] } };
const UNDEAD: PickSpec = { type: "enemy", control: "any", trait: "Undead", staging: true };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
// "If this attack is undefended": a Shadow runs on instruction-level conditions only, so each option holds it.
const UNDEFENDED: Condition = { kind: "undefended" };
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
// The main quest card when it holds time counters (stage 1B: Time 5), and a quest card in play that holds progress.
const MAIN_QUEST_WITH_TIME: PickSpec = { type: "card", control: "any", questCard: true, cardType: "quest", timeCounter: true };
const QUEST_WITH_PROGRESS: PickSpec = { type: "card", control: "any", questCard: true, progress: true };
const THAURDIR_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: [THAURDIR] };
// The three sets, each named as its side quest: a side quest that was defeated flipped into its Clue and notes it was defeated, in play or gone (docs/scenarios/angmar-awakened/the-treachery-of-rhudaur.md, Nightmare).
const SETS: readonly { set: string }[] = [{ set: "Quiet the Spirits" }, { set: "Sift through the Debris" }, { set: "Decipher Ancient Texts" }];
const NOT_DEFEATED = (quest: string): Condition => ({ kind: "not", condition: { kind: "sideQuestDefeated", quest } });
// A Forced after an Undead enemy enters play, whichever way it came (revealed or put into play, then added by a search).
const UNDEAD_ENTERS = (trigger: "encounterEnteredPlay" | "searchedIntoPlay"): Pick<Effect, "trigger" | "subject" | "condition"> => ({ trigger, subject: UNDEAD, condition: { kind: "any", conditions: [IN_STAGING, ACTIVE] } });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904301 setup card. A:2 (Setup): the three sets are set aside by the data's `encounterDeck2` pile, the record adds nothing. A:3: after stage 2B is revealed (so after Thaurdir's Pursuit's own When Revealed has searched) the set of each side quest that was not defeated is shuffled into the encounter deck, and the discard pile with it.
  { id: "904301:setup:1", cardCode: "904301", lines: ["904301:A:2"], timing: "setup", instructions: [] },
  {
    id: "904301:forced:1",
    cardCode: "904301",
    lines: ["904301:A:3"],
    timing: "forced",
    trigger: "afterStageRevealed",
    condition: STAGE_2,
    instructions: [...SETS.map(({ set }): Instruction => ({ verb: "ShuffleSetAsideSet", set, when: NOT_DEFEATED(set) })), { verb: "ShuffleEncounterDiscard" }],
  },

  // 904302 Thaurdir's Hunter. A:1: when it attacks the first player either removes 1 time counter from the main quest (with none the option cannot be done) or the attack is undefended. A:2 (Shadow): with an undefended attack the defending player removes 1 time counter from the main quest or 5 progress from a quest.
  {
    id: "904302:forced:1",
    cardCode: "904302",
    lines: ["904302:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "time", requires: { kind: "canPick", pick: MAIN_QUEST_WITH_TIME }, instructions: [{ verb: "RemoveTimeFromQuest", amount: 1 }] },
          { id: "undefended", instructions: [{ verb: "ConsiderUndefended" }] },
        ],
      },
    ],
  },
  {
    id: "904302:shadow:1",
    cardCode: "904302",
    lines: ["904302:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "time", requires: { kind: "all", conditions: [UNDEFENDED, { kind: "canPick", pick: MAIN_QUEST_WITH_TIME }] }, instructions: [{ verb: "RemoveTimeFromQuest", amount: 1 }] },
          { id: "progress", requires: { kind: "all", conditions: [UNDEFENDED, { kind: "canPick", pick: QUEST_WITH_PROGRESS }] }, instructions: [{ verb: "Pick", pick: QUEST_WITH_PROGRESS }, { verb: "RemoveProgressFrom", amount: 5, target: "picked" }] },
        ],
      },
    ],
  },

  // 904303 Undead Thrall (Indestructible and Surge are keywords). Shadow: it leaves the shadow slot, engages the defending player and is dealt a shadow card of its own.
  { id: "904303:shadow:1", cardCode: "904303", lines: ["904303:A:2"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }, { verb: "DealShadowTo", target: "self", when: { kind: "sourceIn", zone: "engaged" } }] },

  // 904304 Forgotten Courtyard. A:1: +1 Threat for each resource on it. A:2: after an Undead enemy enters play, 1 resource goes on it (in the staging area or as the active location).
  { id: "904304:constant:1", cardCode: "904304", lines: ["904304:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { stat: "resources", of: "self" }, until: "whileSourceInPlay", target: "self" }] },
  { id: "904304:forced:1", cardCode: "904304", lines: ["904304:A:2"], timing: "forced", ...UNDEAD_ENTERS("encounterEnteredPlay"), instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },
  { id: "904304:forced:2", cardCode: "904304", lines: ["904304:A:2"], timing: "forced", ...UNDEAD_ENTERS("searchedIntoPlay"), instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }] },

  // 904305 Charred Cellar. While it is the active location, after an encounter card effect raises a player's threat that player deals 2 damage to a character he controls.
  {
    id: "904305:forced:1",
    cardCode: "904305",
    lines: ["904305:A:1"],
    timing: "forced",
    trigger: "encounterThreatRaised",
    condition: ACTIVE,
    instructions: [{ verb: "AssignDamage", amount: 2, pick: MY_CHARACTER, single: true }],
  },

  // 904306 Malevolent Forces. When Revealed: the questing character with the highest Willpower (the first player chooses among a tie) leaves the quest, and its controller raises his threat by that Willpower. Shadow: if the attack destroys a character, each Undead enemy in play is healed of all damage.
  {
    id: "904306:whenRevealed:1",
    cardCode: "904306",
    lines: ["904306:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "character", control: "any", committed: true, highestWillpower: true, who: "firstPlayer" } },
      { verb: "RemoveFromQuest" },
      { verb: "RaiseThreat", amount: { stat: "willpower", of: "picked" }, who: "pickedController" },
    ],
  },
  {
    id: "904306:shadow:1",
    cardCode: "904306",
    lines: ["904306:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "HealEnemies", trait: "Undead", when: { kind: "x", min: 1 } }] }],
  },

  // 904307 Apostate of Angmar. A:1: the player engaged with it cannot attack Thaurdir. A:2 (Shadow): the top card of the encounter deck is discarded and the attacker gets +X Attack for the attack, X that card's printed Threat.
  { id: "904307:constant:1", cardCode: "904307", lines: ["904307:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "engaged" }, instructions: [{ verb: "ModifyStat", stat: "cannotAttackThaurdir", amount: 1, until: "whileSourceInPlay", target: "engagedSeat" }] },
  {
    id: "904307:shadow:1",
    cardCode: "904307",
    lines: ["904307:A:2"],
    timing: "shadow",
    instructions: [{ verb: "DiscardEncounterTop", count: 1, reset: true }, { verb: "ModifyStat", stat: "attack", amount: { discardedThreat: true }, until: "endOfAttack", target: "attacker" }],
  },

  // 904308 Secret Antechamber (Immune to player card effects is a keyword). A:2: while it is in the staging area no more than 5 progress is placed on the main quest each round (the main quest card only: a current side quest takes its progress free of the cap, as under Torech Gorgor Patrol, 22099:A:2). A:3 (Travel): each player raises his threat by 3.
  { id: "904308:constant:1", cardCode: "904308", lines: ["904308:A:2"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "questProgressCap", amount: 5, until: "whileSourceInPlay", target: "table" }, { verb: "ModifyStat", stat: "questProgressCapMain", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "904308:travel:1", cardCode: "904308", lines: ["904308:A:3"], timing: "travel", instructions: [{ verb: "RaiseThreat", amount: 3, who: "eachSeat" }] },

  // 904309 Life Drain. When Revealed: it is dealt to Thaurdir as a shadow card (with Thaurdir not in play it is discarded). Shadow: Thaurdir as attacker gets +3 Attack for this attack; if the attack destroys a character it attaches to Thaurdir, whoever attacked, and gives him +3 hit points
  // (a Condition attachment, though Thaurdir prints "Cannot have attachments").
  {
    id: "904309:whenRevealed:1",
    cardCode: LIFE_DRAIN,
    lines: ["904309:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: THAURDIR_ENEMY }, { verb: "DealRevealedAsShadow" }],
  },
  {
    id: "904309:shadow:1",
    cardCode: LIFE_DRAIN,
    lines: ["904309:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker", when: { kind: "matches", card: "attacker", pick: THAURDIR_ENEMY } },
      { verb: "AfterAttack", instructions: [{ verb: "AttachCard", to: "named", name: THAURDIR, code: LIFE_DRAIN, when: { kind: "x", min: 1 } }] },
    ],
  },
  { id: "904309:constant:1", cardCode: LIFE_DRAIN, lines: ["904309:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  { id: "904309:constant:2", cardCode: LIFE_DRAIN, lines: ["904309:A:2"], timing: "constant", condition: { kind: "sourceIn", zone: "attached" }, instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount: 3, until: "whileSourceInPlay", target: "host" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
