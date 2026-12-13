import type { Condition, Effect } from "../../../catalog/boundary.ts";
import { EASTERN_ASSAULT, GATE_OF_EREBOR, HOLD_THE_NORTH, IRON_HILLS, MY_HERO, MY_ALLY, QUESTED_HERE, WHILE, eachPlayer } from "./the-siege-of-erebor-shared.ts";

// The five quest cards of The Siege of Erebor (502001 to 502005). Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings). 1A builds the four stages and resolves the When Revealed effects of 2A to 5A (the engine, siege/setup.ts); the
// stages 2 to 5 are the main quests, side B up. "The players quest successfully at this stage" is the Response to `questSucceeded` that the engine tells once for each stage (the condition `questedHere`); "added to the victory display" is the Forced effect
// the quest card hears from the victory display after it is abandoned (`mainQuestAbandoned`, `fromVictory`). The keywords of Dale (Battle) and Erebor (Siege) need no record.
const PLAYERS_EXACTLY = (n: number): Condition => ({ kind: "count", pick: { type: "player", control: "any" }, min: n, max: n });
const AT_STAGE_CHARACTERS = { type: "character", control: "any", atStage: true } as const;
const QUEST_PHASE: Condition = { kind: "phase", is: "Quest" };

export const STAGE_RECORDS: readonly Effect[] = [
  // 502001 The Siege of Erebor. A:1 Setup: four stages, east to west, with the main quest cards 2A to 5A. B:1 When Revealed: the first player reveals 1 Per Player encounter cards (before any player has chosen a stage), then this card is removed from the game.
  { id: "502001:setup:1", cardCode: "502001", lines: ["502001:A:1"], timing: "setup", instructions: [{ verb: "BuildStages" }] },
  { id: "502001:whenRevealed:1", cardCode: "502001", lines: ["502001:B:1"], timing: "whenRevealed", instructions: [{ verb: "RevealEncounter", who: "firstPlayer", times: { players: true } }, { verb: "RemoveFromGame", self: true }] },

  // 502002 The Eastern Defenses. A:1 Hold the North and Eastern Assault go into play in their own area (Eastern Assault on its Easy side in an Easy game). B:1 each player at this stage may draw 1 card. B:2 after it is abandoned reveal exactly 2 encounter cards.
  { id: "502002:whenRevealed:1", cardCode: "502002", lines: ["502002:A:1"], timing: "whenRevealed", instructions: [{ verb: "PutOutsideStages", code: HOLD_THE_NORTH }, { verb: "PutOutsideStages", code: EASTERN_ASSAULT, flipOnEasy: true }] },
  {
    id: "502002:response:1",
    cardCode: "502002",
    lines: ["502002:B:1"],
    timing: "response",
    trigger: "questSucceeded",
    condition: QUESTED_HERE,
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", seats: "atStage", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "draw", instructions: [{ verb: "Draw", amount: 1 }] }, { id: "skip", instructions: [] }] }] }],
  },
  { id: "502002:forced:1", cardCode: "502002", lines: ["502002:B:2"], timing: "forced", trigger: "mainQuestAbandoned", fromVictory: true, instructions: [{ verb: "RevealEncounter", who: "firstPlayer", times: 2 }] },

  // 502003 The Riverlands. A:1 a copy of The Desolation of Smaug becomes this stage's active location. B:1 choose a main quest and heal 1 damage from it. B:2 after it is abandoned each player discards the ally they control with the highest printed cost (a tie: the player chooses).
  { id: "502003:whenRevealed:1", cardCode: "502003", lines: ["502003:A:1"], timing: "whenRevealed", instructions: [{ verb: "MakeSetAsideActive", code: "502023" }] },
  { id: "502003:response:1", cardCode: "502003", lines: ["502003:B:1"], timing: "response", trigger: "questSucceeded", condition: QUESTED_HERE, instructions: [{ verb: "HealMainQuest", amount: 1, quest: "chosen" }] },
  { id: "502003:forced:1", cardCode: "502003", lines: ["502003:B:2"], timing: "forced", trigger: "mainQuestAbandoned", fromVictory: true, instructions: [eachPlayer([{ verb: "Pick", pick: { ...MY_ALLY, printedCost: "highest" } }, { verb: "DiscardPicked" }])] },

  // 502004 Dale (Battle). A:1 with 1 player 1 Iron Hills Reinforcements joins this stage's staging area, with 4 players 1 City Walls (the engine plays 1 or 2 players: the 4 player part never runs). B:2 characters at this stage get +1 Attack in the quest phase.
  // B:3 either 4 damage to an enemy at this stage or 2 damage to an enemy at any stage. B:4 after it is abandoned each player discards 1 hero they control; until the end of the game heroes cannot be healed or leave a discard pile.
  {
    id: "502004:whenRevealed:1",
    cardCode: "502004",
    lines: ["502004:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "AddSetAsideToStaging", code: IRON_HILLS, when: PLAYERS_EXACTLY(1) }, { verb: "AddSetAsideToStaging", code: "502019", when: PLAYERS_EXACTLY(4) }],
  },
  { id: "502004:constant:1", cardCode: "502004", lines: ["502004:B:2"], timing: "constant", condition: QUEST_PHASE, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, ...WHILE, holders: AT_STAGE_CHARACTERS }] },
  {
    id: "502004:response:1",
    cardCode: "502004",
    lines: ["502004:B:3"],
    timing: "response",
    trigger: "questSucceeded",
    condition: QUESTED_HERE,
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "here", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, atStage: true } }, { verb: "DamageCard", amount: 4, target: "picked" }] },
          { id: "anywhere", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, atAnyStage: true } }, { verb: "DamageCard", amount: 2, target: "picked" }] },
        ],
      },
    ],
  },
  {
    id: "502004:forced:1",
    cardCode: "502004",
    lines: ["502004:B:4"],
    timing: "forced",
    trigger: "mainQuestAbandoned",
    fromVictory: true,
    instructions: [
      eachPlayer([{ verb: "Pick", pick: MY_HERO }, { verb: "Discard", target: { kind: "picked" } }]),
      { verb: "ModifyStat", stat: "cannotBeHealed", amount: 1, until: "endOfGame", holders: { type: "hero", control: "any" } },
      { verb: "ModifyStat", stat: "heroesDiscardLocked", amount: 1, until: "endOfGame", target: "table" },
    ],
  },

  // 502005 Erebor (Siege). A:1 Set Gate of Erebor aside (the piles do), with 1 or 2 players 1 Iron Hills Reinforcements joins this stage's staging area, the remaining Iron Hills copies in the deck leave the game (none is dealt there) and the deck is shuffled.
  // B:2 characters at this stage get +1 Defense in the quest phase. B:3 Gate of Erebor joins this stage's staging area. B:4 when it is abandoned the players lose the game.
  {
    id: "502005:whenRevealed:1",
    cardCode: "502005",
    lines: ["502005:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "AddSetAsideToStaging", code: IRON_HILLS, when: { kind: "count", pick: { type: "player", control: "any" }, min: 1, max: 2 } }, { verb: "ShuffleEncounterDeck" }],
  },
  { id: "502005:constant:1", cardCode: "502005", lines: ["502005:B:2"], timing: "constant", condition: QUEST_PHASE, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, ...WHILE, holders: AT_STAGE_CHARACTERS }] },
  { id: "502005:response:1", cardCode: "502005", lines: ["502005:B:3"], timing: "response", trigger: "questSucceeded", condition: QUESTED_HERE, instructions: [{ verb: "AddSetAsideToStaging", code: GATE_OF_EREBOR }] },
  { id: "502005:forced:1", cardCode: "502005", lines: ["502005:B:4"], timing: "forced", trigger: "mainQuestAbandoned", fromVictory: true, instructions: [{ verb: "LoseGame" }] },
];
