import type { Effect } from "../../../catalog/boundary.ts";

import { STAGE_1, STAGE_2, STAGE_3, EACH_PLAYER, EACH_SEAT_RAISES, FIRST_PLAYER, MANY_PLAYERS, CLUE_HELD, clues, SIDE_QUESTS, FROM_DISCARD_TO_STAGING } from "./the-aldburg-plot-kit.ts";

// Rules: rr.quest-advancement, rr.forced, rr.first-player, rr.reveal, rr.optional-engagement, rr.in-player-order, rr.modifiers, faq.progress-without-advancing (data/rules/entries.json).
// The three quest cards and the six encounter side quests of The Aldburg Plot (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings: the Setup and the quest cards, the side quests). Each quest card holds the table flag `claimsClues` (a constant on one of its lines), which turns the
// Clue objectives' hooks on (src/rules/families/eorl/clue-sweep.ts). The piles place the set-aside cards, Garrison Barracks and The Horse's Tail; the Setup record searches the deck.
const CLAIMS_CLUES: Effect["instructions"][number] = { verb: "ModifyStat", stat: "claimsClues", amount: 1, until: "whileSourceInPlay", target: "table" };

export const STAGES: readonly Effect[] = [
  // 301035 Evil Under the Moon (stage 1). A:1 Setup: the first player searches the encounter deck for an enemy and adds it to the staging area, not revealed (2 different enemies with 3 or more players); each enemy found enters the staging area, so its own Forced "enters the staging area" hears it (300039:A:1, the Recreant Rider attacks the first player); the deck is shuffled. B:1 enemies cannot be optionally engaged. B:2 each player raises their
  // threat by 1 at the end of the round. B:3 with 1 or more Clue objectives the stage advances at once (`advanceNow`, a constant "if").
  {
    id: "301035:setup:1",
    cardCode: STAGE_1,
    lines: ["301035:A:1"],
    timing: "setup",
    instructions: [
      EACH_PLAYER([
        { verb: "SearchMove", type: "enemy", to: "staging", deckOnly: true, remember: true, when: FIRST_PLAYER },
        { verb: "AnnounceAddedToStaging", when: FIRST_PLAYER },
        { verb: "SearchMove", type: "enemy", to: "staging", deckOnly: true, different: true, remember: true, when: { kind: "all", conditions: [FIRST_PLAYER, MANY_PLAYERS] } },
        { verb: "AnnounceAddedToStaging", when: { kind: "all", conditions: [FIRST_PLAYER, MANY_PLAYERS] } },
      ]),
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  { id: "301035:constant:1", cardCode: STAGE_1, lines: ["301035:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "301035:forced:1", cardCode: STAGE_1, lines: ["301035:B:2"], timing: "forced", trigger: "endOfRound", instructions: [EACH_SEAT_RAISES(1)] },
  { id: "301035:constant:2", cardCode: STAGE_1, lines: ["301035:B:3"], timing: "constant", instructions: [CLAIMS_CLUES] },
  { id: "301035:constant:3", cardCode: STAGE_1, lines: ["301035:B:3"], timing: "constant", condition: clues(1), instructions: [{ verb: "ModifyStat", stat: "advanceNow", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 301036 Gathering Clues (stage 2). B:1 Response: at the end of the round, with 4 or more Clue objectives, the players may advance to stage 3A.
  { id: "301036:constant:1", cardCode: STAGE_2, lines: ["301036:B:1"], timing: "constant", instructions: [CLAIMS_CLUES] },
  { id: "301036:response:1", cardCode: STAGE_2, lines: ["301036:B:1"], timing: "response", trigger: "endOfRound", condition: clues(4), instructions: [{ verb: "AdvanceStage" }] },

  // 301037 The Uncertain Dawn (stage 3). A:1 When Revealed: every Suspicious card leaves the game (a Clue side prints the trait Clue only), as do the encounter side quests in play; each set-aside Dunland or Garrison enemy joins the staging area, not revealed. B:1 -5 quest points for each Clue.
  // B:2 at the beginning of the quest phase cards are discarded from the top of the encounter deck until an enemy is discarded; it is revealed and added to the staging area. B:3 the stage can be defeated only at the end of the round (`Restrict advance` held while the table's `roundEnding` is down, which a
  // Forced end-of-round effect raises for the window), and defeating it wins the game.
  {
    id: "301037:whenRevealed:1",
    cardCode: STAGE_3,
    lines: ["301037:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "RemoveTraitFromGame", traits: ["Suspicious"], everywhere: true },
      { verb: "RemoveSideQuestsFromGame", names: [...SIDE_QUESTS], everywhere: true },
      { verb: "AddSetAsideToStaging", trait: "Dunland", all: true },
      { verb: "AddSetAsideToStaging", trait: "Garrison", all: true },
    ],
  },
  { id: "301037:constant:1", cardCode: STAGE_3, lines: ["301037:B:1"], timing: "constant", instructions: [CLAIMS_CLUES, { verb: "ModifyStat", stat: "questPoints", amount: { count: CLUE_HELD, times: 5, negative: true }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "301037:forced:1",
    cardCode: STAGE_3,
    lines: ["301037:B:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "phase", is: "Quest" },
    instructions: [{ verb: "DiscardUntil", type: "enemy", reshuffle: true }, { verb: "RevealCard", card: "picked" }],
  },
  { id: "301037:constant:2", cardCode: STAGE_3, lines: ["301037:B:3"], timing: "constant", condition: { kind: "flag", stat: "roundEnding", holder: "table", is: false }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "301037:forced:2", cardCode: STAGE_3, lines: ["301037:B:3"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "ModifyStat", stat: "roundEnding", amount: 1, until: "endOfRound", target: "table" }] },
];

// The side quests (301012 to 301017), each added to the staging area by the card before it in the chain. Each A:2 is a Forced effect "After this stage is defeated" (the trigger `questDefeated`).
const defeated = (code: string, line: string, instructions: Effect["instructions"]): Effect => ({ id: `${code}:forced:2`, cardCode: code, lines: [line], timing: "forced", trigger: "questDefeated", instructions });
const add = (code: string): Effect["instructions"][number] => ({ verb: "AddSetAsideToStaging", code });

export const SIDE_QUEST_RECORDS: readonly Effect[] = [
  // 301012 Red Harvest. A:1 after an enemy engages a player, that player deals 2 damage to a character they control. A:2 the discard pile is shuffled into the deck; each player in player order discards until an enemy is discarded and adds it to the staging area; The Armoury is added.
  { id: "301012:forced:1", cardCode: "301012", lines: ["301012:A:1"], timing: "forced", trigger: "engaged", instructions: [{ verb: "Pick", pick: { type: "character", control: "you" } }, { verb: "DamageCard", amount: 2, target: "picked" }] },
  defeated("301012", "301012:A:2", [{ verb: "ShuffleEncounterDiscard" }, EACH_PLAYER(FROM_DISCARD_TO_STAGING("enemy")), add("301024")]),
  // 301013 The Prisoner in White. A:1 the players cannot travel to locations (every location of the scenario) or make one active with player card effects. A:2 Ossian is added.
  { id: "301013:constant:1", cardCode: "301013", lines: ["301013:A:1"], timing: "constant", instructions: [{ verb: "Restrict", what: "travel", anyLocation: true }, { verb: "Restrict", what: "makeActive" }] },
  defeated("301013", "301013:A:2", [add("301021")]),
  // 301014 The Man with the Twisted Lip. A:1 each player raises their threat by 1 at the end of the round. A:2 The Spy Master is added.
  { id: "301014:forced:1", cardCode: "301014", lines: ["301014:A:1"], timing: "forced", trigger: "endOfRound", instructions: [EACH_SEAT_RAISES(1)] },
  defeated("301014", "301014:A:2", [add("301020")]),
  // 301015 A Fire Rises. A:1 each event costs 1 more to play. A:2 Spreading Inferno is revealed (an objective: it enters the staging area and its Guarded keyword fires).
  { id: "301015:constant:1", cardCode: "301015", lines: ["301015:A:1"], timing: "constant", instructions: [{ verb: "IncreaseCost", amount: 1, pick: { type: "card", cardType: "event", control: "any" } }] },
  defeated("301015", "301015:A:2", [{ verb: "RevealSetAside", trait: "Inferno" }]),
  // 301016 A Case of Identity. A:1 at the end of the staging step cards are discarded until an enemy is discarded; it is revealed. A:2 Great Mead Hall is added.
  { id: "301016:forced:1", cardCode: "301016", lines: ["301016:A:1"], timing: "forced", trigger: "stagingStepEnds", instructions: [{ verb: "DiscardUntil", type: "enemy", reshuffle: true }, { verb: "RevealCard", card: "picked" }] },
  defeated("301016", "301016:A:2", [add("301025")]),
  // 301017 Whisperer in the Darkness. A:1 after a location is explored each player raises their threat by 1. A:2 The Whisperer is added.
  { id: "301017:forced:1", cardCode: "301017", lines: ["301017:A:1"], timing: "forced", trigger: "locationExplored", instructions: [EACH_SEAT_RAISES(1)] },
  defeated("301017", "301017:A:2", [add("301019")]),
];

