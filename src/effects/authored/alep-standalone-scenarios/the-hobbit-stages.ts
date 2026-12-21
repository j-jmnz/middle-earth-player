import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The six quest stages, the Adventure objective (We Must Away and Waylaid) and Terms of The Hobbit (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings). Each stage lasts two rounds: We Must Away is revealed, the players spend a round, the Adventure objective
// flips to its Waylaid side at the end of it and reveals a Plight objective, and at the end of a second round the Resolution effects trigger and We Must Away is revealed again (alep.the-hobbit-quest-structure). A Resolution line is a record of the timing `resolution`,
// resolved only by the verb TriggerResolution.
const RESOLUTION = { timing: "resolution" } as const;
export const BILBO = "503007";
export const ADVENTURE = "503024";
const LONGING = "503023";
// "While attached to a hero": the card it is attached to is a hero.
const ON_HERO: Condition = { kind: "matches", card: "host", pick: { type: "hero", control: "any" } };
const PLANNING: Condition = { kind: "phase", is: "Planning" };
// A revealed card runs every When Revealed record whatever side it shows, so each record of the Adventure objective names its side.
const SIDE_A: Condition = { kind: "faceUp", side: "A" };
const SIDE_B: Condition = { kind: "faceUp", side: "B" };
const RIDDLE_WON = { type: "card", control: "any", from: "victory", trait: "Riddle" } as const satisfies PickSpec;
type PerPlayer = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"][number];
const ATTEMPT = (type: "character" | "attachment"): PerPlayer => ({ verb: "Each", pick: { type, control: "you", state: "ready" }, upTo: 99, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }, { verb: "NoteRiddled" }] });

const SPIDER = { type: "enemy", control: "any", trait: "Spider" } as const satisfies PickSpec;
const NOT_BAGGINS = { type: "character", control: "you", exceptSphere: ["baggins"] } as const satisfies PickSpec;
const SMAUG = { type: "objective", control: "any", names: ["Smaug the Wealthy"] } as const satisfies PickSpec;
const BOLG = { type: "enemy", control: "any", staging: true, names: ["Bolg"] } as const satisfies PickSpec;
const SPIDER_POISON = (trigger: "declaredDefender" | "declaredAttacker", id: string): Effect => ({ id, cardCode: "503004", lines: ["503004:B:2"], timing: "forced", trigger, subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: SPIDER }, instructions: [{ verb: "PlacePoison", target: "subject" }] });

// Stages 4 to 6 and the three player-side objects (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings).
const LATE_STAGE_RECORDS: readonly Effect[] = [
  // 503004 Leaving the Path. A:1 and B:1 are one constant: the poison tokens take hit points (hobbit/poison.ts). A:2 each player poisons 3 different non-Baggins characters, searches the deck for Old Fat Spider and engages it; a location joins the staging area. B:2 a character that defends against or
  // attacks a Spider takes a poison token. B:3 Resolution: poison tokens become damage; B at the stage: The Web-cutter with 8 Per Player progress, The Stinging Fly with fewer enemies in play than players.
  { id: "503004:constant:1", cardCode: "503004", lines: ["503004:A:1", "503004:B:1"], timing: "constant", instructions: [] },
  {
    id: "503004:whenRevealed:1",
    cardCode: "503004",
    lines: ["503004:A:2"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Each", pick: NOT_BAGGINS, upTo: 3, rest: [], instructions: [{ verb: "PlacePoison" }] }] },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", title: "Old Fat Spider", type: "enemy", to: "engaged", deckOnly: true }] },
      { verb: "ShuffleEncounterDeck" },
      { verb: "DiscardUntil", type: "location" },
      { verb: "MoveEncounterCard", card: "picked", to: "staging" },
    ],
  },
  SPIDER_POISON("declaredDefender", "503004:forced:1"),
  SPIDER_POISON("declaredAttacker", "503004:forced:2"),
  {
    id: "503004:resolution:1",
    cardCode: "503004",
    lines: ["503004:B:3"],
    ...RESOLUTION,
    instructions: [
      { verb: "ReplacePoisonWithDamage" },
      { verb: "EarnBoon", code: "503016", when: { kind: "stageProgress", min: 8, perStartedPlayer: true } },
      { verb: "EarnBoon", code: "503015", when: { kind: "not", condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true }, min: 1, perPlayer: true } } },
    ],
  },
  // 503005 Barrels out of Bond. A:1 each player puts 13 barrel tokens on their player cards; heroes (but Baggins heroes) with fewer than 2 and allies and player attachments with none are discarded; Drowner of Friends if all characters left are unique, Barrel-rider if no restricted attachment is
  // left; the stage flips. B:1 the Adventure objective and the barrels leave the game and Smaug is revealed. B:2 Resolution: Thror's Golden Cup for 1 resource on Smaug, The Arkenstone too for 4; Smaug leaves the game and the quest advances.
  {
    id: "503005:whenRevealed:1",
    cardCode: "503005",
    lines: ["503005:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DistributeBarrels", amount: 13 }] },
      { verb: "Each", pick: { type: "card", control: "any", hobbit: "needsBarrels" }, instructions: [{ verb: "Discard", target: { kind: "picked" } }] },
      { verb: "EarnBoon", code: "503017", when: { kind: "hobbit", is: "allUnique" } },
      { verb: "EarnBoon", code: "503018", when: { kind: "hobbit", is: "allUnrestricted" } },
      { verb: "FlipToBack" },
    ],
  },
  { id: "503005:whenRevealed:2", cardCode: "503005", lines: ["503005:B:1"], timing: "whenRevealed", instructions: [{ verb: "RemoveCodeFromGame", code: ADVENTURE }, { verb: "ClearBarrels" }, { verb: "RevealByCode", code: "503057" }] },
  {
    id: "503005:resolution:1",
    cardCode: "503005",
    lines: ["503005:B:2"],
    ...RESOLUTION,
    instructions: [
      { verb: "Pick", pick: SMAUG },
      { verb: "EarnBoon", code: "503019", when: { kind: "not", condition: { kind: "less", left: { stat: "resources", of: "picked" }, right: 1 } } },
      { verb: "EarnBoon", code: "503020", when: { kind: "not", condition: { kind: "less", left: { stat: "resources", of: "picked" }, right: 4 } } },
      { verb: "RemoveCodeFromGame", code: "503057" },
      { verb: "AdvanceStage" },
    ],
  },
  // 503006 The Battle of the Five Armies. A:1 resources leave the characters; Bolg and the Stage 3 enemies that went to the Stage 6 pile join the staging area; the Stage 6 objectives are set aside; each player engages 2 different Army enemies of the pile; the Stage 3 and
  // Stage 6 piles make the encounter deck; the stage flips. B:1 no quest and no travel phase; Bolg is immune to player card effects and stays in the staging area. B:2 each player raises their threat by 5 or discards a hero. B:3 destroying Bolg wins.
  {
    id: "503006:whenRevealed:1",
    cardCode: "503006",
    lines: ["503006:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Each", pick: { type: "character", control: "any" }, instructions: [{ verb: "DiscardResources", all: true, target: "picked" }] },
      { verb: "MoveFromStagePile", stage: 6, to: "staging", code: "503068" },
      { verb: "MoveFromStagePile", stage: 6, to: "staging", type: "enemy", trait: "Stage 3" },
      { verb: "MoveFromStagePile", stage: 6, to: "setAside", type: "objective" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchStagePile", stage: 6, count: 2, trait: "Army", type: "enemy" }] },
      { verb: "BuildFinalDeck" },
      { verb: "FlipToBack" },
    ],
  },
  {
    id: "503006:constant:1",
    cardCode: "503006",
    lines: ["503006:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "skipQuestPhase", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "skipTravel", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: BOLG },
      { verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", holders: BOLG },
      { verb: "ModifyStat", stat: "leavesStagingWhenDefeated", amount: 1, until: "whileSourceInPlay", holders: BOLG },
    ],
  },
  {
    id: "503006:forced:1",
    cardCode: "503006",
    lines: ["503006:B:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }] }, { id: "hero", requires: { kind: "canPick", pick: { type: "hero", control: "you" } }, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }] }] }] }],
  },
  // 503006:B:3, second sentence ("each player earns the right to be able to put Master Burglar in play during the setup of future scenarios"): no game effect. The right is the player's to state at the next briefing (src/campaign/briefing.ts, `masterBurglar`; user decision, 2026-12-20).
  { id: "503006:triggered:1", cardCode: "503006", lines: ["503006:B:3"], timing: "triggered", trigger: "enemyDestroyed", subject: BOLG, instructions: [{ verb: "WinGame" }] },
  // 503007 Bilbo Baggins A:2: Action, spend 1 Baggins resource, then each player may draw 1 card.
  {
    id: "503007:action:1",
    cardCode: BILBO,
    lines: ["503007:A:2"],
    timing: "action",
    cost: { kind: "resources", amount: 1, sphere: "baggins" },
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "draw", instructions: [{ verb: "Draw", amount: 1 }] }, { id: "skip", instructions: [] }] }] }],
  },
  // 503021 Without a Hat: no player plays an attachment; at the end of the first round it leaves the game. 503022 Two by Two: no more than 2 cards played in a planning phase.
  { id: "503021:constant:1", cardCode: "503021", lines: ["503021:A:1"], timing: "constant", instructions: [{ verb: "CannotPlay", pick: { type: "card", control: "you", cardType: "attachment" }, anyPlayer: true }] },
  { id: "503021:forced:1", cardCode: "503021", lines: ["503021:A:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "round", is: 1 }, instructions: [{ verb: "RemoveFromGame", self: true }] },
  { id: "503022:constant:1", cardCode: "503022", lines: ["503022:A:1"], timing: "constant", condition: PLANNING, instructions: [] },
  // 503023 Longing for Home. A:1 is the settle sweep (hobbit/longing.ts: it attaches itself to the hero with the highest Willpower). A:2 while attached: its host gets -2 Willpower, and after a Title boon is earned it is shuffled into its owner's deck.
  { id: "503023:forced:2", cardCode: LONGING, lines: ["503023:A:1"], timing: "forced", trigger: "discardedFromHand", subject: "self", instructions: [] },
  { id: "503023:constant:2", cardCode: LONGING, lines: ["503023:A:2"], timing: "constant", condition: ON_HERO, instructions: [{ verb: "ModifyStat", stat: "willpower", amount: -2, until: "whileSourceInPlay", target: "host" }] },
  { id: "503023:forced:1", cardCode: LONGING, lines: ["503023:A:2"], timing: "forced", trigger: "titleBoonEarned", condition: ON_HERO, instructions: [{ verb: "PutOnDeck", position: "shuffle", target: "self" }] },
  // 503025 Terms: exhausted boons ready at the beginning of each refresh phase (alep.the-hobbit-boons-area).
  { id: "503025:forced:4", cardCode: "503025", lines: ["503025:A:1"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Refresh" }, instructions: [{ verb: "Each", pick: { type: "card", control: "any", state: "exhausted", hobbit: "inBoons" }, instructions: [{ verb: "Ready", target: "picked" }] }] },
];

export const STAGE_RECORDS: readonly Effect[] = [
  ...LATE_STAGE_RECORDS,
  // 503001 An Unexpected Party. A:1 the piles are created (the boons area is a zone of the table; Bilbo, the boons, the burdens and the Adventure objective are dealt set aside; Terms is dealt into the staging area). B:1 the first player may add Without a Hat to the staging area to earn
  // Lucky Number. B:2 at the end of the first planning phase the first player takes control of Bilbo and the Adventure objective is revealed (We Must Away advances to stage 2 in that window).
  { id: "503001:setup:1", cardCode: "503001", lines: ["503001:A:1"], timing: "setup", instructions: [{ verb: "CreateStagePiles" }] },
  { id: "503001:whenRevealed:1", cardCode: "503001", lines: ["503001:B:1"], timing: "whenRevealed", instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "hat", instructions: [{ verb: "AddSetAsideToStaging", code: "503021" }, { verb: "EarnBoon", code: "503008" }] }, { id: "skip", instructions: [] }] }] },
  { id: "503001:triggered:1", cardCode: "503001", lines: ["503001:B:2"], timing: "triggered", trigger: "endOfPhase", condition: PLANNING, instructions: [{ verb: "ReturnSetAsideHero", code: BILBO }, { verb: "RevealSetAside", trait: "Adventure" }] },
  // 503002 Roast Mutton. A:1 the four Longing for Home are dealt into the players' decks. B:1 Resolution.
  { id: "503002:whenRevealed:1", cardCode: "503002", lines: ["503002:A:1"], timing: "whenRevealed", instructions: [{ verb: "DealBurdens" }] },
  {
    id: "503002:resolution:1",
    cardCode: "503002",
    lines: ["503002:B:1"],
    ...RESOLUTION,
    instructions: [{ verb: "EarnBoon", code: "503009", when: { kind: "stageProgress", min: 6, perStartedPlayer: true } }, { verb: "EarnBoon", code: "503010", when: { kind: "inVictory", code: "503027", is: true } }],
  },
  // 503003 Caverns Dim. A:1 Bilbo's Magic Ring is earned, Riddles in the Dark joins the staging area, the Riddle Deck is built and the stage keeps its side A. A:2 at the end of the planning phase the Riddle cards in the victory display decide (fewer than 3 lose, 5 earn He that Walks Unseen),
  // each player may ready up to 5 cards they exhausted for the riddles, the deck leaves the game and the stage flips (its text stays: it fires once because it needs the Riddle Deck). B:1 Treetops joins the staging area. B:2 Resolution: below twice the characters in play, each character is discarded or its player mills 3.
  // B:3 Resolution: the Goblin and Warg enemies in play go to the Stage 6 pile; the first player may add Two by Two to earn Friend of Bears.
  { id: "503003:whenRevealed:1", cardCode: "503003", lines: ["503003:A:1"], timing: "whenRevealed", instructions: [{ verb: "EarnBoon", code: "503011" }, { verb: "AddSetAsideToStaging", code: "503041" }, { verb: "BuildRiddleDeck" }, { verb: "HoldStageFaceup" }] },
  {
    id: "503003:forced:1",
    cardCode: "503003",
    lines: ["503003:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [PLANNING, { kind: "hobbit", is: "riddleDeck" }] },
    instructions: [
      { verb: "LoseGame", reason: "Fewer than 3 Riddle cards in the victory display", when: { kind: "count", pick: RIDDLE_WON, max: 2 } },
      { verb: "EarnBoon", code: "503012", when: { kind: "count", pick: RIDDLE_WON, min: 5 } },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Each", pick: { type: "card", control: "you", hobbit: "riddled" }, upTo: 5, instructions: [{ verb: "Ready", target: "picked" }] }] },
      { verb: "RemoveRiddleDeck" },
      { verb: "FlipHeldStage" },
    ],
  },
  {
    id: "503003:resolution:1",
    cardCode: "503003",
    lines: ["503003:B:2"],
    ...RESOLUTION,
    condition: { kind: "hobbit", is: "lowProgress" },
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Each", pick: { type: "character", control: "you" }, instructions: [{ verb: "Choose", who: "actor", options: [{ id: "discard", instructions: [{ verb: "Discard", target: { kind: "picked" } }] }, { id: "mill", instructions: [{ verb: "DiscardFromDeck", amount: 3 }] }] }] }] }],
  },
  {
    id: "503003:resolution:2",
    cardCode: "503003",
    lines: ["503003:B:3"],
    ...RESOLUTION,
    instructions: [
      { verb: "MoveToStagePile", stage: 6, traits: ["Goblin", "Warg"] },
      { verb: "Choose", who: "firstPlayer", options: [{ id: "bears", instructions: [{ verb: "AddSetAsideToStaging", code: "503022" }, { verb: "EarnBoon", code: "503014" }] }, { id: "skip", instructions: [] }] },
    ],
  },
  // 503024 We Must Away. A:1 the stage piles move on and the quest advances. A:2 at the end of the round it flips to Waylaid, whose When Revealed reveals the Plight objective; B:3 at the end of the next round the Resolution effects trigger and it flips back, revealing We Must Away again.
  { id: "503024:whenRevealed:1", cardCode: ADVENTURE, lines: ["503024:A:1"], timing: "whenRevealed", condition: SIDE_A, instructions: [{ verb: "AdvanceStageFromPile" }, { verb: "AdvanceStage" }] },
  { id: "503024:forced:1", cardCode: ADVENTURE, lines: ["503024:A:2"], timing: "forced", trigger: "endOfRound", condition: SIDE_A, instructions: [{ verb: "FlipToBack" }] },
  { id: "503024:constant:1", cardCode: ADVENTURE, lines: ["503024:B:1"], timing: "constant", condition: SIDE_B, instructions: [{ verb: "ModifyStat", stat: "shadowCardsImmune", amount: 1, until: "whileSourceInPlay", target: "table" }] },
  { id: "503024:whenRevealed:2", cardCode: ADVENTURE, lines: ["503024:B:2"], timing: "whenRevealed", condition: SIDE_B, instructions: [{ verb: "RevealSetAside", trait: "Plight" }] },
  { id: "503024:forced:2", cardCode: ADVENTURE, lines: ["503024:B:3"], timing: "forced", trigger: "endOfRound", condition: SIDE_B, instructions: [{ verb: "TriggerResolution", scope: "inPlay" }, { verb: "FlipToFront" }] },
  // 503025 Terms. A:1 the amount B is read from the boons area; A:2 is the rule of an empty encounter deck (rr.running-out-of-cards), A:3 the rule of Guarded (X) (wor.guarded-x): the engine applies both.
  { id: "503025:constant:1", cardCode: "503025", lines: ["503025:A:1"], timing: "constant", instructions: [] },
  { id: "503025:constant:2", cardCode: "503025", lines: ["503025:A:2"], timing: "constant", instructions: [] },
  { id: "503025:constant:3", cardCode: "503025", lines: ["503025:A:3"], timing: "constant", instructions: [] },
  // 503007 Bilbo Baggins. A:1 he gains no resources from player card effects and the first player controls him. A:3 is the template's.
  { id: "503007:constant:1", cardCode: BILBO, lines: ["503007:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noPlayerCardResources", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ControlledBy", who: "firstPlayer", card: "self" }] },
];

// 503041 Riddles in the Dark. A:1 Planning Action, as often as the Riddle Deck holds a card: the top card goes to the victory display, and each player in turn from the first player exhausts any ready characters and attachments they control, then raises their threat by 1 for each letter of the title their exhausted
// cards' titles lack (the letters as a multiset, Example 2 of alep.faq-the-hobbit-riddles-examples). A:2 only points to the rules page.
export const RIDDLE_RECORDS: readonly Effect[] = [
  {
    id: "503041:action:1",
    cardCode: "503041",
    lines: ["503041:A:1"],
    timing: "action",
    condition: { kind: "all", conditions: [PLANNING, { kind: "hobbit", is: "riddleCards" }] },
    instructions: [{ verb: "RevealRiddle" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [ATTEMPT("character"), ATTEMPT("attachment"), { verb: "ScoreRiddle" }] }],
  },
  { id: "503041:constant:1", cardCode: "503041", lines: ["503041:A:2"], timing: "constant", instructions: [] },
];
