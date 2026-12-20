import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The six quest stages, the Adventure objective (We Must Away and Waylaid) and Terms of The Hobbit (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings). Each stage lasts two rounds: We Must Away is revealed, the players spend a round, the Adventure objective
// flips to its Waylaid side at the end of it and reveals a Plight objective, and at the end of a second round the Resolution effects trigger and We Must Away is revealed again (alep.the-hobbit-quest-structure). A Resolution line is a record of the timing `resolution`,
// resolved only by the verb TriggerResolution.
const RESOLUTION = { timing: "resolution" } as const;
export const BILBO = "503007";
export const ADVENTURE = "503024";
const PLANNING: Condition = { kind: "phase", is: "Planning" };
// A revealed card runs every When Revealed record whatever side it shows, so each record of the Adventure objective names its side.
const SIDE_A: Condition = { kind: "faceUp", side: "A" };
const SIDE_B: Condition = { kind: "faceUp", side: "B" };
const RIDDLE_WON = { type: "card", control: "any", from: "victory", trait: "Riddle" } as const satisfies PickSpec;
type PerPlayer = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"][number];
const ATTEMPT = (type: "character" | "attachment"): PerPlayer => ({ verb: "Each", pick: { type, control: "you", state: "ready" }, upTo: 99, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }, { verb: "NoteRiddled" }] });

export const STAGE_RECORDS: readonly Effect[] = [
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
  { id: "503003:whenRevealed:1", cardCode: "503003", lines: ["503003:A:1"], timing: "whenRevealed", instructions: [{ verb: "EarnBoon", code: "503011" }, { verb: "AddSetAsideToStaging", code: "503041" }, { verb: "BuildRiddleDeck" }] },
  { id: "503003:constant:1", cardCode: "503003", lines: ["503003:A:1"], timing: "constant", instructions: [{ verb: "HoldStageFaceup" }] },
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
  { id: "503003:whenRevealed:2", cardCode: "503003", lines: ["503003:B:1"], timing: "whenRevealed", instructions: [{ verb: "AddSetAsideToStaging", code: "503042" }] },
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
