import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The City of Corsairs Nightmare (deck 9054, data/printed/nightmare.json). The setup card carries two lines through the stage swap: when stage 2B is revealed Umbar Bridge and Inspiring Fury are carried to the second encounter deck (`CarryToSecondDeck` `codes`, as the campaign card carries
// its boons), and once stage 3A has resolved The Cursed Sword is taken out of the encounter deck and attached to Captain Sahír when he enters play (the Black Sword's way). Side B is the recipe the build applies (its lines are inert). The Raiders gather resources: the cards add them to Raider
// enemies (`PlaceResourceTokens`) and read them (Corsair Loyalist's undefended attacks, Umbar Bridge's cancel). New to the box: the first progress of the round canceled on the quest (`questProgressCancel`), the starred Forced effects of a Sailing test (`sailingLooked`, `discardedInSailingTest`,
// `committedAllyToSailing`, `shiftedOnCourse`), the attacks considered undefended (`attacksUndefended`) and the excess of Sahír's attacks becoming resources (`excessToResources`). The readings are in docs/scenarios/dream-chaser/the-city-of-corsairs.md (Nightmare).
// Rules: dcce.from-sea-to-land, dcce.corsair-deck, dcce.sailing-tests, dcce.heading, dcce.boarding, dcce.ship-objectives, rr.forced, rr.first-player, rr.defending-player, rr.lasting-effects, rr.step-6-4-1, rr.step-6-4-2, rr.step-6-4-3, rr.shadow-effects, rr.reveal, rr.travel,
// rr.engaged, rr.damage, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const IN_STAGING = { kind: "sourceIn", zone: "staging" } as const satisfies Condition;
const STAGE = (name: string): Condition => ({ kind: "matches", card: "subject", pick: { type: "card", control: "any", names: [name] } });
// The Raider enemies in play, staged or engaged; the Raiders engaged with the defending player; "an attacking enemy that is a Raider".
const RAIDER: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Raider" };
const ENGAGED_RAIDER_OF_YOU: PickSpec = { type: "enemy", control: "any", engaged: "you", trait: "Raider" };
const RAIDER_ATTACKS: Condition = { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", trait: "Raider" } };
const SAHIR_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Captain Sahír"] };
const UMBAR_BRIDGE = "905405";
const INSPIRING_FURY = "905406";
const CURSED_SWORD = "905407";
// "Cancel all Wheel symbols found": more symbols than any test can find.
const ALL_SYMBOLS = 99;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905401 The City of Corsairs Nightmare (setup card). A:2: when stage 2B (Fate of the Dream-chaser) is revealed each copy of Umbar Bridge and Inspiring Fury in the encounter deck and its discard pile is carried to the second encounter deck. A:3: once stage 3A (The Haven of Umbar) has resolved
  // The Cursed Sword is found in the encounter deck (not its discard pile) and set aside, and it is attached to Captain Sahír when he enters play.
  { id: "905401:forced:1", cardCode: "905401", lines: ["905401:A:2"], timing: "forced", trigger: "stageRevealed", condition: STAGE("Fate of the Dream-chaser"), instructions: [{ verb: "CarryToSecondDeck", codes: [UMBAR_BRIDGE, INSPIRING_FURY] }] },
  { id: "905401:forced:2", cardCode: "905401", lines: ["905401:A:3"], timing: "forced", trigger: "afterStageRevealed", condition: STAGE("The Haven of Umbar"), instructions: [{ verb: "SetAsideFromDeck", code: CURSED_SWORD, deckOnly: true }] },
  { id: "905401:forced:3", cardCode: "905401", lines: ["905401:A:3"], timing: "forced", trigger: "encounterEnteredPlay", subject: SAHIR_ENEMY, instructions: [{ verb: "AttachSetAsideTo", code: CURSED_SWORD, to: "Captain Sahír" }] },

  // 905402 Patrol Ship (Boarding 2 is a keyword). A:2: after you shift your heading on-course it gets -40 engagement cost this round. A:3 (starred Forced): when a Sailing test looks at it, before the symbols are counted, the first player either adds it to the staging area or cancels every Wheel symbol found.
  { id: "905402:forced:1", cardCode: "905402", lines: ["905402:A:2"], timing: "forced", trigger: "shiftedOnCourse", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -40, until: "endOfRound", target: "self" }] },
  {
    id: "905402:forced:2",
    cardCode: "905402",
    lines: ["905402:A:3"],
    timing: "forced",
    trigger: "sailingLooked",
    subject: "self",
    condition: { kind: "sourceIn", zone: "encounterDeck" },
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "stage", instructions: [{ verb: "MoveEncounterCard", card: "self", to: "staging" }] },
          { id: "cancel", instructions: [{ verb: "ModifyStat", stat: "sailingCancel", amount: ALL_SYMBOLS, until: "endOfPhase", target: "table" }] },
        ],
      },
    ],
  },

  // 905403 Corsair Loyalist. A:1: with 4 or more resources on it its attacks are considered undefended. A:2 (Shadow): a Raider attacker gets 2 resources, or the defending player lets it make an additional attack after this one.
  {
    id: "905403:constant:1",
    cardCode: "905403",
    lines: ["905403:A:1"],
    timing: "constant",
    condition: { kind: "matches", card: "self", pick: { type: "enemy", control: "any", staging: true, minResources: 4 } },
    instructions: [{ verb: "ModifyStat", stat: "attacksUndefended", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "905403:shadow:1",
    cardCode: "905403",
    lines: ["905403:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "resources", requires: RAIDER_ATTACKS, instructions: [{ verb: "PlaceResourceTokens", amount: 2, on: "attacker" }] },
          { id: "attack", requires: RAIDER_ATTACKS, instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] },
        ],
      },
    ],
  },

  // 905404 Walls of Umbar. A:1: in the staging area it gains "Forced: After a player commits an ally to a Sailing test, raise his or her threat by 1." A:2 (starred Forced): after a Sailing test discards it, each player raises their threat by 1 for each ally they committed to that test.
  { id: "905404:forced:1", cardCode: "905404", lines: ["905404:A:1"], timing: "forced", trigger: "committedAllyToSailing", condition: IN_STAGING, instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
  { id: "905404:forced:2", cardCode: "905404", lines: ["905404:A:2"], timing: "forced", trigger: "discardedInSailingTest", subject: "self", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RaiseThreat", amount: { sailingAllies: true }, who: "actor" }] }] },

  // 905405 Umbar Bridge. A:1: in the staging area the first X progress that would be placed on the current quest each round is canceled, X the most resources on one Raider enemy in play, read live. A:2 (Travel): until the end of the round each Corsair enemy has no engagement cost.
  { id: "905405:constant:1", cardCode: "905405", lines: ["905405:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "questProgressCancel", amount: { resourcesOn: RAIDER, max: true }, until: "whileSourceInPlay", target: "table" }] },
  { id: "905405:travel:1", cardCode: "905405", lines: ["905405:A:2"], timing: "travel", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -99, until: "endOfRound", target: "enemies", trait: "Corsair" }] },

  // 905406 Inspiring Fury (Surge is a keyword). A:2 When Revealed: the first player picks among the enemies in play with the highest Attack and it is dealt to that enemy as a facedown shadow card. A:3 (Shadow): the encounter discard pile is shuffled into the deck, the attacker is dealt 3 more
  // shadow cards and no shadow effect can be canceled during this attack.
  { id: "905406:whenRevealed:1", cardCode: "905406", lines: ["905406:A:2"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, highestAttack: true, who: "firstPlayer" } }, { verb: "DealRevealedAsShadow" }] },
  {
    id: "905406:shadow:1",
    cardCode: "905406",
    lines: ["905406:A:3"],
    timing: "shadow",
    instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "DealShadowTo", target: "attacker", times: 3 }, { verb: "ModifyStat", stat: "allShadowsUncancelable", amount: 1, until: "endOfAttack", target: "table" }],
  },

  // 905407 The Cursed Sword. A:1: no player card effect discards it. A:2: it counts as a Weapon attachment: once each round, the excess damage of Captain Sahír's attack becomes resources on him once the attack ends.
  { id: "905407:constant:1", cardCode: CURSED_SWORD, lines: ["905407:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeDiscardedByPlayer", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "905407:constant:2", cardCode: CURSED_SWORD, lines: ["905407:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Weapon" }, { verb: "ModifyStat", stat: "excessToResources", amount: 1, until: "whileSourceInPlay", target: "host" }] },

  // 905408 Umbar Patrol. A:1: at the end of the encounter phase each copy in the staging area adds 2 resources to the Raider enemy with the most (the first player chooses among those tied). A:2 (Shadow): 1 resource on each Raider enemy engaged with the defending player.
  {
    id: "905408:forced:1",
    cardCode: "905408",
    lines: ["905408:A:1"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Encounter" }, IN_STAGING] },
    instructions: [{ verb: "Pick", pick: { ...RAIDER, mostResources: true, who: "firstPlayer" } }, { verb: "PlaceResourceTokens", amount: 2, on: "picked" }],
  },
  { id: "905408:shadow:1", cardCode: "905408", lines: ["905408:A:2"], timing: "shadow", instructions: [{ verb: "Each", pick: ENGAGED_RAIDER_OF_YOU, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "picked" }] }] },

  // 905409 Raise the Alarm!. A:1 When Revealed: cards are discarded from the top of the encounter deck until a Raider enemy is discarded, which is added to the staging area with 3 resources; no Raider in the deck, none is added. A:2 (Shadow): a Raider attacker gets 1 resource for each damage its attack dealt, once it ends.
  { id: "905409:whenRevealed:1", cardCode: "905409", lines: ["905409:A:1"], timing: "whenRevealed", instructions: [{ verb: "DiscardUntil", type: "enemy", trait: "Raider" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }, { verb: "PlaceResourceTokens", amount: 3, on: "picked" }] },
  { id: "905409:shadow:1", cardCode: "905409", lines: ["905409:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", when: RAIDER_ATTACKS, instructions: [{ verb: "PlaceResourceTokens", amount: { dealt: true }, on: "self" }] }] },

  // 905410 Slave Trade. A:1 When Revealed: each player deals 2 damage to an ally they control; for each ally destroyed by it the first player picks a Raider enemy in play and places on it resources equal to the ally's resource cost. A:2 (Shadow): the defending player discards an attachment they
  // control, and a Raider attacker gets resources equal to its printed cost.
  {
    id: "905410:whenRevealed:1",
    cardCode: "905410",
    lines: ["905410:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          { verb: "Pick", pick: { type: "ally", control: "you" } },
          { verb: "DamageCard", amount: 2, target: "picked" },
          // Each Pick appends one entry, "" when it found no card, so the picked card is this player's ally (or nothing), never an earlier player's.
          { verb: "Pick", pick: { ...RAIDER, who: "firstPlayer" }, when: { kind: "matches", card: "picked", pick: { type: "card", control: "any", cardType: "ally" }, inPlay: false } },
          { verb: "PlaceResourceTokens", amount: { stat: "cost", of: "previous" }, on: "picked", when: { kind: "matches", card: "previous", pick: { type: "card", control: "any", cardType: "ally" }, inPlay: false } },
        ],
      },
    ],
  },
  {
    id: "905410:shadow:1",
    cardCode: "905410",
    lines: ["905410:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }, { verb: "PlaceResourceTokens", amount: { stat: "cost", of: "picked" }, on: "attacker", when: RAIDER_ATTACKS }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
