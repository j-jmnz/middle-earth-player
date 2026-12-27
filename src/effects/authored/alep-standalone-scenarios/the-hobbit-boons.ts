import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The boons of The Hobbit (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Readings): cards that lie in the boons area once earned, and whose Actions and Responses the first player triggers through Bilbo (families/alep-standalone/hobbit/hooks.ts, the trigger bar).
// An Action that adds the boon to the victory display pays it as a cost (`addSelfToVictory`), which also takes it out of the boons area, so B falls.
const VICTORY = { kind: "addSelfToVictory" } as const;
const FIVE_ARMIES: Condition = { kind: "stageIsCurrent", code: "503006" };
const THREE_PLAYERS: Condition = { kind: "count", pick: { type: "player", control: "any" }, min: 3 };
const FEWER_THAN_3: Condition = { kind: "not", condition: THREE_PLAYERS };
const ENEMY_IN_PLAY = { type: "enemy", control: "any", staging: true } as const satisfies PickSpec;
const MY_CHARACTER = { type: "character", control: "you" } as const satisfies PickSpec;
type PerPlayer = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"];
const EACH_PLAYER = (instructions: PerPlayer): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
// Reveals the card the Choose names; the third option holds both when 3 or more players play.
const EITHER = (first: string, second: string, bothCondition: Condition): Instruction => ({
  verb: "Choose",
  who: "actor",
  options: [
    { id: first, instructions: [{ verb: "RevealByCode", code: first }] },
    { id: second, instructions: [{ verb: "RevealByCode", code: second }] },
    { id: "both", requires: bothCondition, instructions: [{ verb: "RevealByCode", code: first }, { verb: "RevealByCode", code: second }] },
  ],
});
const ATTRIBUTES: PerPlayer = [
  { verb: "ModifyStat", stat: "willpower", amount: 2, until: "endOfRound", target: "picked" },
  { verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfRound", target: "picked" },
  { verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfRound", target: "picked" },
];

export const BOON_RECORDS: readonly Effect[] = [
  { id: "503008:action:1", cardCode: "503008", lines: ["503008:A:1"], timing: "action", cost: VICTORY, instructions: [EACH_PLAYER([{ verb: "Pick", pick: { type: "character", control: "any", controlledBy: "actor", who: "firstPlayer" } }, ...ATTRIBUTES])] },
  { id: "503009:action:1", cardCode: "503009", lines: ["503009:A:1"], timing: "action", cost: VICTORY, instructions: [{ verb: "LowerThreat", amount: 3, who: "eachSeat" }] },
  {
    id: "503010:action:1",
    cardCode: "503010",
    lines: ["503010:A:1"],
    timing: "action",
    cost: VICTORY,
    instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "damage", requires: { kind: "canPick", pick: ENEMY_IN_PLAY }, instructions: [{ verb: "Pick", pick: ENEMY_IN_PLAY }, { verb: "DamageCard", amount: 2, target: "picked" }] }, { id: "skip", instructions: [] }] }])],
  },
  // 503011 Bilbo's Magic Ring: it enters play with 1 Per Player resources; a Response cancels up to 3 damage just dealt to Bilbo.
  { id: "503011:triggered:1", cardCode: "503011", lines: ["503011:A:1"], timing: "triggered", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "PlaceResourceTokens", amount: { players: true }, on: "self" }] },
  {
    id: "503011:response:1",
    cardCode: "503011",
    lines: ["503011:A:2"],
    timing: "response",
    trigger: "damageDealt",
    subject: { type: "hero", control: "any", names: ["Bilbo Baggins"] },
    cost: { kind: "resources", amount: 1, from: "self" },
    instructions: [{ verb: "CancelDamage", amount: 3 }],
  },
  // 503012 He that Walks Unseen: 1 non-unique enemy engaged with a player cannot attack that player this phase; with 3 or more players, up to 2.
  {
    id: "503012:action:1",
    cardCode: "503012",
    lines: ["503012:A:1"],
    timing: "action",
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", nonUnique: true } },
    cost: VICTORY,
    instructions: [
      { verb: "Each", pick: { type: "enemy", control: "any", nonUnique: true }, upTo: 1, when: FEWER_THAN_3, instructions: [{ verb: "BarAttack", scope: "any", until: "endOfPhase", target: "picked" }] },
      { verb: "Each", pick: { type: "enemy", control: "any", nonUnique: true }, upTo: 2, when: THREE_PLAYERS, instructions: [{ verb: "BarAttack", scope: "any", until: "endOfPhase", target: "picked" }] },
    ],
  },
  { id: "503013:action:1", cardCode: "503013", lines: ["503013:A:1"], timing: "action", condition: FIVE_ARMIES, cost: VICTORY, instructions: [{ verb: "RevealByCode", code: "503063" }, { verb: "ShuffleEncounterDeck" }] },
  { id: "503014:action:1", cardCode: "503014", lines: ["503014:A:1"], timing: "action", condition: FIVE_ARMIES, cost: VICTORY, instructions: [EITHER("503061", "503062", THREE_PLAYERS)] },
  {
    id: "503015:action:1",
    cardCode: "503015",
    lines: ["503015:A:1"],
    timing: "action",
    cost: VICTORY,
    instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "ready", requires: { kind: "canPick", pick: { ...MY_CHARACTER, state: "exhausted" } }, instructions: [{ verb: "Pick", pick: { ...MY_CHARACTER, state: "exhausted" } }, { verb: "Ready", target: "picked" }] }, { id: "skip", instructions: [] }] }])],
  },
  {
    id: "503016:action:1",
    cardCode: "503016",
    lines: ["503016:A:1"],
    timing: "action",
    cost: VICTORY,
    instructions: [
      EACH_PLAYER([
        { verb: "Each", pick: { type: "card", control: "you", from: "discard" }, upTo: 5, instructions: [{ verb: "PutOnDeck", position: "shuffle", target: "picked" }] },
        { verb: "Pick", pick: { type: "card", control: "you", from: "deck" } },
        { verb: "MovePicked", to: "hand" },
        { verb: "ShuffleDeck" },
      ]),
    ],
  },
  {
    id: "503017:action:1",
    cardCode: "503017",
    lines: ["503017:A:1"],
    timing: "action",
    cost: VICTORY,
    instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "return", requires: { kind: "canPick", pick: { type: "ally", control: "you", from: "discard" } }, instructions: [{ verb: "Pick", pick: { type: "ally", control: "you", from: "discard" } }, { verb: "PutIntoPlay", card: "picked" }] }, { id: "skip", instructions: [] }] }])],
  },
  { id: "503018:action:1", cardCode: "503018", lines: ["503018:A:1"], timing: "action", condition: FIVE_ARMIES, cost: VICTORY, instructions: [{ verb: "RevealByCode", code: "503058" }] },
  { id: "503019:action:1", cardCode: "503019", lines: ["503019:A:1"], timing: "action", cost: VICTORY, instructions: [EACH_PLAYER([{ verb: "Pick", pick: { type: "hero", control: "you", poolReach: true } }, { verb: "AddResources", amount: 2, to: "picked" }])] },
  { id: "503020:action:1", cardCode: "503020", lines: ["503020:A:1"], timing: "action", condition: FIVE_ARMIES, cost: VICTORY, instructions: [EITHER("503060", "503059", THREE_PLAYERS)] },
];
