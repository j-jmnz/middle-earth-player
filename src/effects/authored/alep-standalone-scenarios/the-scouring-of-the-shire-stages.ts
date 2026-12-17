import type { Condition, Effect, PickSpec } from "../../../catalog/boundary.ts";

// The five quest stages, Frodo Baggins, Saruman and the three set-aside locations of The Scouring of the Shire (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Readings). The engine is the alep-standalone family's
// (src/rules/families/alep-standalone). This file holds no AUTHORED_EFFECTS: the scenario's file lists its records.
export const SARUMAN = "500007";
export const BRANDYWINE_GATE = "500008";
export const THREE_FARTHING_STONE = "500009";
export const GRIMAS_CHOICE = "500015";
const SHIRRIFF = { type: "enemy", control: "any", staging: true, trait: "Shirriff" } as const satisfies PickSpec;
const ENGAGED_SHIRRIFF = { type: "enemy", control: "any", trait: "Shirriff", engaged: "you" } as const satisfies PickSpec;
/** A ready hero the acting player controls with a resource in its pool. */
const HERO_WITH_RESOURCE = { type: "hero", control: "you", state: "ready", hasResources: true } as const satisfies PickSpec;
const PLAYERS_3_OR_4: Condition = { kind: "count", pick: { type: "player", control: "any" }, min: 3 };
const THEN: Condition = { kind: "thenResolves" };
const NO_RUFFIAN_ENGAGED: Condition = { kind: "all", conditions: [THEN, { kind: "count", pick: { type: "enemy", control: "any", trait: "Ruffian", engaged: "you" }, max: 0 }] };
const ON_STAGE_SIDE = { until: "whileSourceInPlay" } as const;

export const STAGE_RECORDS: readonly Effect[] = [
  // 500001 Many Partings. A:1 the Sharkey treacheries (set aside by the piles) form the Sharkey deck, shuffled; the other cards named are set aside by the piles. B:1 Action: exhaust a ready non-Fellowship hero and discard 1 resource from its pool (a hero with none cannot pay), then 2 tokens go on the set-aside Saruman.
  { id: "500001:setup:1", cardCode: "500001", lines: ["500001:A:1"], timing: "setup", instructions: [{ verb: "BuildSecondDeck", deck: "sharkey", trait: "Sharkey" }, { verb: "ShuffleEncounterDeck" }] },
  {
    id: "500001:action:1",
    cardCode: "500001",
    lines: ["500001:B:1"],
    timing: "action",
    condition: { kind: "canPick", pick: { ...HERO_WITH_RESOURCE, exceptSphere: "fellowship" } },
    instructions: [{ verb: "Pick", pick: { ...HERO_WITH_RESOURCE, exceptSphere: "fellowship" } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "DiscardResources", amount: 1, target: "picked" }, { verb: "AddResourcesSetAside", codes: [SARUMAN], amount: 2 }],
  },
  { id: "500001:triggered:1", cardCode: "500001", lines: ["500001:B:2"], timing: "triggered", trigger: "endOfPhase", condition: { kind: "phase", is: "Planning" }, instructions: [{ verb: "AdvanceStage" }] },

  // 500002 Escorted "Prisoners". A:1 the set-aside Gate is the active location (any other goes back to staging) and the Stone joins the staging area. B:1 at most 12 progress (its quest points). B:2 at the end of the quest phase, with no progress placed here by questing the first player raises their threat by 3;
  // with more than 3, each player engaged with 2 or more Shirriffs may discard 1 of them (a discard, not a destruction: Indestructible does not stop it).
  { id: "500002:whenRevealed:1", cardCode: "500002", lines: ["500002:A:1"], timing: "whenRevealed", instructions: [{ verb: "MakeSetAsideActive", code: BRANDYWINE_GATE }, { verb: "AddSetAsideToStaging", code: THREE_FARTHING_STONE }] },
  // The table notes only the progress questing places while this stage is the quest (families/alep-standalone/questing-note.ts); the Forced effect below reads it.
  { id: "500002:constant:3", cardCode: "500002", lines: ["500002:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noteQuestingProgress", amount: 1, ...ON_STAGE_SIDE, target: "table" }] },
  { id: "500002:constant:2", cardCode: "500002", lines: ["500002:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "stageCapped", amount: 1, ...ON_STAGE_SIDE, target: "self" }] },
  { id: "500002:forced:1", cardCode: "500002", lines: ["500002:B:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "questProgressNoted", is: false }] }, instructions: [{ verb: "RaiseThreat", amount: 3, who: "firstPlayer" }] },
  {
    id: "500002:forced:2",
    cardCode: "500002",
    lines: ["500002:B:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, { kind: "questProgressNoted", is: true, min: 4 }] },
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", requires: { kind: "count", pick: ENGAGED_SHIRRIFF, min: 2 }, instructions: [{ verb: "Pick", pick: ENGAGED_SHIRRIFF }, { verb: "Discard", target: { kind: "picked" } }] }, { id: "keep", instructions: [] }] }],
      },
    ],
  },

  // 500003 Raise the Shire. A:1 3 of the set-aside non-Doom side quests (4 with 3 or 4 players) are put into play, drawn by the game's seed. B:1 after a side quest is defeated a Shirriff is searched in the deck and the discard pile (alep.errata.500003). B:2 at the end of the round 1 token here, each player's
  // threat rises by the tokens here, and then the players may advance.
  {
    id: "500003:whenRevealed:1",
    cardCode: "500003",
    lines: ["500003:A:1"],
    timing: "whenRevealed",
    instructions: [
      ...[1, 2, 3].map((): Effect["instructions"][number] => ({ verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" })),
      { verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom", when: PLAYERS_3_OR_4 },
    ],
  },
  { id: "500003:forced:1", cardCode: "500003", lines: ["500003:B:1"], timing: "forced", trigger: "questCardDefeated", subject: { type: "card", control: "any", sideQuest: true }, instructions: [{ verb: "SearchMove", trait: "Shirriff", type: "enemy", to: "staging" }, { verb: "ShuffleEncounterDeck" }] },
  {
    id: "500003:forced:2",
    cardCode: "500003",
    lines: ["500003:B:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "PlaceResourceTokens", amount: 1, on: "self" },
      { verb: "RaiseThreat", amount: { stat: "resources", of: "self" }, who: "eachSeat" },
      { verb: "Choose", who: "firstPlayer", options: [{ id: "advance", instructions: [{ verb: "AdvanceStage" }] }, { id: "stay", instructions: [] }] },
    ],
  },

  // 500004 The Battle of Bywater. A:1 the discard pile joins the deck, the Shirriff enemies in play and in the deck leave the game, the first player searches the deck and the victory display for a Gang of Ruffians and engages it, each player with no Ruffian engaged searches the deck for one and engages it, the deck is
  // shuffled, X enemies are discarded into the staging area (X: the encounter side quests in play) and those side quests leave the game. B:1 the Ruffians are indestructible while a Ruffian in play has hit points left. B:2 with no enemy in play the quest advances.
  {
    id: "500004:whenRevealed:1",
    cardCode: "500004",
    lines: ["500004:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ShuffleEncounterDiscard" },
      { verb: "RemoveEnemiesWithTrait", trait: "Shirriff" },
      // "Then": what follows the first player's search of the Gang of Ruffians is attempted only when it found a card (rr.then).
      { verb: "SearchMove", title: "Gang of Ruffians", type: "enemy", to: "engagedFirstPlayer", victory: true, full: true },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", trait: "Ruffian", type: "enemy", to: "engaged", when: NO_RUFFIAN_ENGAGED }] },
      { verb: "ShuffleEncounterDeck", when: THEN },
      { verb: "Repeat", times: { count: { type: "card", control: "any", cardType: "encounter-side-quest" } }, instructions: [{ verb: "DiscardUntil", type: "enemy", when: THEN }, { verb: "MoveEncounterCard", card: "picked", to: "staging", when: THEN }] },
      { verb: "RemoveSideQuestsFromGame", names: ["Rouse the Cottons", "Awake! Fire, Foes! Awake!", "Set up Barriers", "Muster the Tooks", "Ambush Sharkey’s Men", "Find the Gaffer", "Watch the East Road", "Gríma’s Choice"], when: THEN },
    ],
  },
  {
    id: "500004:constant:1",
    cardCode: "500004",
    lines: ["500004:B:1"],
    timing: "constant",
    condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true, trait: "Ruffian", hitPointsLeft: true }, min: 1 },
    instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, ...ON_STAGE_SIDE, holders: { type: "enemy", control: "any", staging: true, trait: "Ruffian" } }],
  },
  { id: "500004:constant:2", cardCode: "500004", lines: ["500004:B:2"], timing: "constant", condition: { kind: "enemyInPlay", is: false }, instructions: [{ verb: "ModifyStat", stat: "advanceNow", amount: 1, ...ON_STAGE_SIDE, target: "self" }] },

  // 500005 The Very Last Stroke. A:1 the combat phase ends and Saruman and Gríma's Choice join the staging area. B:1 X is 6 Per Player and the stage holds at most as much progress as Saruman holds tokens. B:2 Action: exhaust a hero and discard 1 token from its pool to add 1 token to Saruman.
  // B:3 the stage cannot be defeated while Saruman is in play; defeating it wins.
  { id: "500005:whenRevealed:1", cardCode: "500005", lines: ["500005:A:1"], timing: "whenRevealed", instructions: [{ verb: "EndPhase", when: { kind: "phase", is: "Combat" } }, { verb: "AddSetAsideToStaging", code: SARUMAN }, { verb: "AddSetAsideToStaging", code: GRIMAS_CHOICE }] },
  {
    id: "500005:constant:1",
    cardCode: "500005",
    lines: ["500005:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 6 }, ...ON_STAGE_SIDE, target: "self" },
      { verb: "ModifyStat", stat: "stageCappedByTokens", amount: 1, ...ON_STAGE_SIDE, target: "self" },
      { verb: "ModifyStat", stat: "tokenCapsStage", amount: 1, ...ON_STAGE_SIDE, holders: { type: "enemy", control: "any", staging: true, names: ["Saruman"] } },
    ],
  },
  {
    id: "500005:action:1",
    cardCode: "500005",
    lines: ["500005:B:2"],
    timing: "action",
    condition: { kind: "all", conditions: [{ kind: "canPick", pick: HERO_WITH_RESOURCE }, { kind: "inPlay", code: SARUMAN, is: true }] },
    instructions: [{ verb: "Pick", pick: HERO_WITH_RESOURCE }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "DiscardResources", amount: 1, target: "picked" }, { verb: "PlaceResourceTokens", amount: 1, code: SARUMAN }],
  },
  { id: "500005:constant:2", cardCode: "500005", lines: ["500005:B:3"], timing: "constant", condition: { kind: "inPlay", code: SARUMAN, is: true }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "500005:questResolution:1", cardCode: "500005", lines: ["500005:B:3"], timing: "questResolution", instructions: [{ verb: "WinGame" }] },

  // 500007 Saruman. A:1 immune to player card effects, cannot be engaged, and his Sharkey cards' effects cannot be canceled. A:2 at the end of the staging step he gets 1 Per Player tokens and the first player reveals the top Sharkey card, which goes to the bottom of its deck afterward.
  { id: "500007:constant:1", cardCode: SARUMAN, lines: ["500007:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, ...ON_STAGE_SIDE, target: "self" }, { verb: "ModifyStat", stat: "cannotBeEngaged", amount: 1, ...ON_STAGE_SIDE, target: "self" }, { verb: "ModifyStat", stat: "sharkeyUncancelable", amount: 1, ...ON_STAGE_SIDE, target: "table" }] },
  { id: "500007:forced:1", cardCode: SARUMAN, lines: ["500007:A:2"], timing: "forced", trigger: "stagingStepEnds", instructions: [{ verb: "PlaceResourceTokens", amount: { players: true }, on: "self" }, { verb: "RevealFromDeck", deck: "sharkey" }] },

  // 500008 Brandywine Gate, 500009 Three-farthing Stone. The Gate: after it is explored each player searches the deck for a Feather-capped Shirriff and engages it. The Stone (X is 3 Per Player): immune to player card effects; no travel here without 12 progress on the stage; after it leaves play explored each player reduces threat by 3.
  { id: "500008:forced:1", cardCode: BRANDYWINE_GATE, lines: ["500008:A:2"], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", title: "Feather-capped Shirriff", type: "enemy", to: "engaged", deckOnly: true }] }, { verb: "ShuffleEncounterDeck" }] },
  {
    id: "500009:constant:1",
    cardCode: THREE_FARTHING_STONE,
    lines: ["500009:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 3 }, ...ON_STAGE_SIDE, target: "self" }, { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, ...ON_STAGE_SIDE, target: "self" }],
  },
  { id: "500009:constant:2", cardCode: THREE_FARTHING_STONE, lines: ["500009:A:1"], timing: "constant", condition: { kind: "not", condition: { kind: "stageProgress", min: 12 } }, instructions: [{ verb: "Restrict", what: "travel" }] },
  { id: "500009:response:1", cardCode: THREE_FARTHING_STONE, lines: ["500009:A:2"], timing: "response", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "LowerThreat", amount: 3, who: "actor" }] }] },
];

export { SHIRRIFF };
