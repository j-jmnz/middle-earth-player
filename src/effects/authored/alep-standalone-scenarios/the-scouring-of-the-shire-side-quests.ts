import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The encounter side quests of The Scouring of the Shire (500015 to 500022). Front A is the side quest; when it is defeated it flips and side B (Roused Hobbits) is revealed (families/alep-standalone/flip.ts). Readings are in docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings).
const SIDE_A = { kind: "faceUp", side: "A" } as const satisfies Condition;
const SIDE_B = { kind: "faceUp", side: "B" } as const satisfies Condition;
const CURRENT = { kind: "currentQuest", is: "self" } as const satisfies Condition;
const WHILE = { until: "whileSourceInPlay" } as const;
const SARUMAN_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Saruman"] };
const RUFFIAN_IN_DISCARD: PickSpec = { type: "enemy", control: "any", from: "encounterDiscard", trait: "Ruffian" };
const READY_HERO: PickSpec = { type: "hero", control: "you", state: "ready" };
const NO_PROGRESS_HERE = { kind: "flag", stat: "progressPlacedHere", holder: "self", is: false } as const satisfies Condition;
const PLAYERS_EXACTLY = (n: number) => ({ kind: "count", pick: { type: "player", control: "any" }, min: n, max: n }) as const satisfies Condition;
const FLIP_WHEN_DEFEATED = (code: string, line: string, n: number): Effect => ({ id: `${code}:forced:${n}`, cardCode: code, lines: [line], timing: "forced", trigger: "questDefeating", condition: SIDE_A, instructions: [{ verb: "FlipToBackWhenDefeated" }] });
const quest = (code: string, line: string, n: number, instructions: Instruction[], extra: Partial<Effect> = {}): Effect => ({ id: `${code}:constant:${n}`, cardCode: code, lines: [line], timing: "constant", condition: SIDE_A, instructions, ...extra }) as Effect;

// Side B of each: "While attached, counts as a Condition attachment with the text: ..." and "When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it ...".
const roused = (code: string): Effect[] => [
  { id: `${code}:constant:9`, cardCode: code, lines: [`${code}:B:1`], timing: "constant", condition: SIDE_B, instructions: [{ verb: "CountsAs", cardType: "attachment" }, { verb: "GrantTurncoat" }, { verb: "ModifyStat", stat: "removedWithHost", amount: 1, ...WHILE, target: "self" }] },
  { id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:B:2`], timing: "whenRevealed", condition: SIDE_B, instructions: [{ verb: "AttachToEngagedEnemy", trait: "Shirriff" }] },
];

export const SIDE_QUEST_RECORDS: readonly Effect[] = [
  // 500015 Gríma's Choice (Doom). X is 3 Per Player; it cannot be the current quest while The Very Last Stroke has quest points left (the main stage holds fewer than 6 Per Player progress). Forced: when defeated, Saruman is discarded from play.
  { id: "500015:constant:1", cardCode: "500015", lines: ["500015:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 3 }, ...WHILE, target: "self" }] },
  { id: "500015:constant:2", cardCode: "500015", lines: ["500015:A:1"], timing: "constant", condition: { kind: "not", condition: { kind: "stageProgress", min: 6, perStartedPlayer: true } }, instructions: [{ verb: "ModifyStat", stat: "cannotBeCurrentQuest", amount: 1, ...WHILE, target: "self" }] },
  { id: "500015:forced:1", cardCode: "500015", lines: ["500015:A:2"], timing: "forced", trigger: "questDefeating", instructions: [{ verb: "DiscardAllInPlay", pick: SARUMAN_ENEMY }] },

  // 500016 Rouse the Cottons. While it is the current quest, allies cannot commit to the quest.
  quest("500016", "500016:A:1", 1, [{ verb: "ModifyStat", stat: "cannotQuest", amount: 1, ...WHILE, holders: { type: "ally", control: "any" } }], { condition: { kind: "all", conditions: [SIDE_A, CURRENT] } }),
  FLIP_WHEN_DEFEATED("500016", "500016:A:2", 1),

  // 500017 Awake! Fire, Foes! Awake! Encounter Action (any player): engage a Ruffian from the discard pile. Response: after the first player destroys an enemy, 2 progress here.
  { id: "500017:action:1", cardCode: "500017", lines: ["500017:A:1"], timing: "action", anyPlayer: true, condition: { kind: "all", conditions: [SIDE_A, { kind: "canPick", pick: RUFFIAN_IN_DISCARD }] }, instructions: [{ verb: "Pick", pick: RUFFIAN_IN_DISCARD }, { verb: "MoveEncounterCard", card: "picked", to: "engaged" }] },
  { id: "500017:response:1", cardCode: "500017", lines: ["500017:A:2"], timing: "response", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", staging: true }, condition: { kind: "all", conditions: [SIDE_A, { kind: "firstPlayer" }] }, instructions: [{ verb: "PlaceProgressOn", amount: 2, target: "self" }] },
  FLIP_WHEN_DEFEATED("500017", "500017:A:3", 1),

  // 500018 Set up Barriers. Players cannot draw cards. Action: spend 1 Per Player resources as a group to place 3 progress here (one record for each number of players). Forced: when defeated, the first player discards all resources from each hero they control, then it flips.
  quest("500018", "500018:A:1", 1, [{ verb: "ModifyStat", stat: "cannotDraw", amount: 1, ...WHILE, target: "table" }]),
  ...[1, 2, 3, 4].map((n): Effect => ({
    id: `500018:action:${n}`,
    cardCode: "500018",
    lines: ["500018:A:2"],
    timing: "action",
    anyPlayer: true,
    condition: { kind: "all", conditions: [SIDE_A, PLAYERS_EXACTLY(n), { kind: "resources", min: n, group: true }] },
    instructions: [{ verb: "SpendResources", amount: n, group: true, anyPool: true }, { verb: "PlaceProgressOn", amount: 3, target: "self" }],
  })),
  { id: "500018:forced:1", cardCode: "500018", lines: ["500018:A:3"], timing: "forced", trigger: "questDefeating", instructions: [{ verb: "DiscardAllHeroResources" }] },
  FLIP_WHEN_DEFEATED("500018", "500018:A:3", 2),

  // 500019 Muster the Tooks. X is 4 Per Player. While it is the current quest, heroes cannot commit to the quest.
  quest("500019", "500019:A:1", 1, [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 4 }, ...WHILE, target: "self" }]),
  quest("500019", "500019:A:1", 2, [{ verb: "ModifyStat", stat: "cannotQuest", amount: 1, ...WHILE, holders: { type: "hero", control: "any" } }], { condition: { kind: "all", conditions: [SIDE_A, CURRENT] } }),
  FLIP_WHEN_DEFEATED("500019", "500019:A:2", 1),

  // 500020 Ambush Sharkey's Men. Forced: after a Gang of Ruffians is defeated, it flips. Forced: at the end of the quest phase, with no progress placed here this round, a Ruffian is searched (deck and discard pile) into the staging area and the deck is shuffled.
  { id: "500020:forced:1", cardCode: "500020", lines: ["500020:A:1"], timing: "forced", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", staging: true, names: ["Gang of Ruffians"] }, condition: SIDE_A, instructions: [{ verb: "FlipToBack" }] },
  { id: "500020:forced:2", cardCode: "500020", lines: ["500020:A:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "all", conditions: [SIDE_A, { kind: "phase", is: "Quest" }, NO_PROGRESS_HERE] }, instructions: [{ verb: "SearchMove", trait: "Ruffian", type: "enemy", to: "staging" }, { verb: "ShuffleEncounterDeck" }] },

  // 500021 Find the Gaffer. Travel Action (any player): exhaust a hero you control to place 2 progress here; you cannot declare defenders or attackers this round.
  {
    id: "500021:action:1",
    cardCode: "500021",
    lines: ["500021:A:1"],
    timing: "action",
    anyPlayer: true,
    condition: { kind: "all", conditions: [SIDE_A, { kind: "phase", is: "Travel" }, { kind: "canPick", pick: READY_HERO }] },
    instructions: [
      { verb: "Pick", pick: READY_HERO },
      { verb: "Exhaust", target: { kind: "picked" } },
      { verb: "PlaceProgressOn", amount: 2, target: "self" },
      { verb: "ModifyStat", stat: "cannotAttack", amount: 1, until: "endOfRound", holders: { type: "character", control: "you" } },
      { verb: "ModifyStat", stat: "cannotDefend", amount: 1, until: "endOfRound", holders: { type: "character", control: "you" } },
    ],
  },
  FLIP_WHEN_DEFEATED("500021", "500021:A:2", 1),

  // 500022 Watch the East Road. It cannot be the current quest; X is 1 plus 1 Per Player. Response (alep.errata.500022): at the beginning of the staging step the first player places any number of progress here and reveals an equal number of encounter cards.
  quest("500022", "500022:A:1", 1, [{ verb: "ModifyStat", stat: "cannotBeCurrentQuest", amount: 1, ...WHILE, target: "self" }, { verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 1, plus: 1 }, ...WHILE, target: "self" }]),
  {
    id: "500022:response:1",
    cardCode: "500022",
    lines: ["500022:A:2"],
    timing: "response",
    trigger: "stagingStepBegins",
    condition: SIDE_A,
    instructions: [
      { verb: "ChooseAmount", upTo: [{ stat: "questPoints", of: "self" }] },
      { verb: "PlaceProgressOn", amount: { x: true }, target: "self" },
      { verb: "RevealEncounter", who: "firstPlayer", times: { x: true } },
    ],
  },
  FLIP_WHEN_DEFEATED("500022", "500022:A:3", 2),

  ...["500016", "500017", "500018", "500019", "500020", "500021", "500022"].flatMap(roused),
];
