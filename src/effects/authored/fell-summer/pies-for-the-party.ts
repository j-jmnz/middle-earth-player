import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for Pies for the Party (fell-summer cycle part 1, no campaign card). Every line is read from the scan ledger (data/printed/); the Distractions and Ruffians sets are in the shared files.
// Rules: rr.player-elimination, rr.effects, rr.replacement-effects, rr.attachment-cards, rr.restricted, rr.first-player, rr.step-3-4, mec108.time-x, rr.printed, rr.engagement-check, rr.travel, faq.additional-attacks (data/rules/entries.json).
// The readings are in docs/scenarios/fell-summer/pies-for-the-party.md.

const RASCALS = "307051";
const TREE = "307049";
const EAST_ROAD = "307050";
const TOOK = "307057";
const BURGLAR = "307058";
const HANKERING = "307059";
const MARKET = "307060";
const PROTECTOR = "307061";
const TOLL = "307062";
const STAGE_1 = "307097";
const STAGE_2 = "307098";

const WHILE = { until: "whileSourceInPlay" } as const;
const MY_READY_CHARACTER: PickSpec = { type: "character", control: "you", state: "ready" };
const EMPTY_FOOD: Condition = { kind: "less", left: { stat: "resources", of: "self" }, right: 1 };
const FOOD_LEFT: Condition = { kind: "not", condition: EMPTY_FOOD };
type Branch = Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"];
const LOSE_MINE: Branch[number] = { verb: "PiesLoseFood", who: "actor" };
const firstPlayer: Condition = { kind: "firstPlayer" };

// Each Food objective: "Forced: After a resource token is discarded from it, <effect>. After the last resource token is discarded from it, its controller is eliminated" (307052 to 307056). One record for both sentences: elimination at once, else the effect.
const food = (code: string, effect: readonly Instruction[]): Effect => ({
  id: `${code}:forced:1`,
  cardCode: code,
  lines: [`${code}:A:1`, `${code}:A:2`],
  timing: "forced",
  trigger: "piesFoodTaken",
  subject: "self",
  instructions: [{ verb: "EliminatePlayer", when: EMPTY_FOOD }, ...effect.map((instruction) => ({ ...instruction, when: FOOD_LEFT }) as Instruction)],
});

// "Shadow: Either discard 1 resource token from your Food objective, or <other>" (307057, 307058, 307062).
const tokenOr = (id: string, instructions: Branch, requires?: Condition): Instruction => ({
  verb: "Choose",
  who: "actor",
  options: [{ id: "food", instructions: [LOSE_MINE] }, { id, ...(requires ? { requires } : {}), instructions: [...instructions] }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // The Party Tree: cannot leave play (the immunity is the keyword; a location is never destroyed, so the second flag keeps every move out of play from moving it), and Hungry enemies engage anyone.
  { id: `${TREE}:constant:1`, cardCode: TREE, lines: [`${TREE}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotLeavePlay", amount: 1, ...WHILE, target: "self" }, { verb: "ModifyStat", stat: "cannotLeaveUnlessDestroyed", amount: 1, ...WHILE, target: "self" }] },
  { id: `${TREE}:constant:2`, cardCode: TREE, lines: [`${TREE}:A:2`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCostZero", amount: 1, ...WHILE, target: "enemies", trait: "Hungry" }] },

  // The East Road.
  { id: `${EAST_ROAD}:constant:1`, cardCode: EAST_ROAD, lines: [`${EAST_ROAD}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { count: { type: "location", control: "any", names: ["The East Road"], notSource: true } }, ...WHILE, target: "self" }] },
  { id: `${EAST_ROAD}:travel:1`, cardCode: EAST_ROAD, lines: [`${EAST_ROAD}:A:2`], timing: "travel", instructions: [{ verb: "ImmediateAttackEach", trait: "Hungry", own: true, when: { kind: "flag", holder: "table", stat: "piesNoRoadTravel", is: false } }] },
  {
    id: `${EAST_ROAD}:shadow:1`,
    cardCode: EAST_ROAD,
    lines: [`${EAST_ROAD}:A:3`],
    timing: "shadow",
    instructions: [
      { verb: "ImmediateAttack", afterThis: true, when: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", trait: "Hungry" } } },
      { verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: { kind: "not", condition: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", trait: "Hungry" } } } },
    ],
  },

  // Westfarthing Rascals: indestructible and immune are keywords (307051:A:1).
  { id: `${RASCALS}:constant:1`, cardCode: RASCALS, lines: [`${RASCALS}:A:2`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "piesFoodForDamage", amount: 1, ...WHILE, target: "self" }] },

  // The Food objectives.
  food("307052", [{ verb: "Pick", pick: MY_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }]),
  food("307053", [{ verb: "DiscardRandomFromHand" }]),
  food("307054", [{ verb: "AssignDamage", amount: 2, pick: { type: "character", control: "you" } }]),
  food("307055", [{ verb: "RaiseThreat", amount: 3, who: "actor" }]),
  food("307056", [{ verb: "PiesRemoveDeckTop", amount: 8 }]),

  // Tattling Took.
  { id: `${TOOK}:constant:1`, cardCode: TOOK, lines: [`${TOOK}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attackedByWillpower", amount: 1, ...WHILE, target: "self" }] },
  { id: `${TOOK}:forced:1`, cardCode: TOOK, lines: [`${TOOK}:A:2`], timing: "forced", trigger: "optionallyEngaged", subject: "self", instructions: [{ verb: "RaiseThreat", amount: { fell: "piesFoodTokens" }, who: "actor" }] },
  { id: `${TOOK}:shadow:1`, cardCode: TOOK, lines: [`${TOOK}:A:3`], timing: "shadow", instructions: [tokenOr("threat", [{ verb: "RaiseThreat", amount: 5, who: "actor" }])] },

  // Bywater Burglar.
  { id: `${BURGLAR}:constant:1`, cardCode: BURGLAR, lines: [`${BURGLAR}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attackedByDefense", amount: 1, ...WHILE, target: "self" }] },
  { id: `${BURGLAR}:forced:1`, cardCode: BURGLAR, lines: [`${BURGLAR}:A:2`], timing: "forced", trigger: "endOfPhase", condition: { kind: "phase", is: "Combat" }, instructions: [{ verb: "PiesLoseFood", who: "engaged" }] },
  { id: `${BURGLAR}:shadow:1`, cardCode: BURGLAR, lines: [`${BURGLAR}:A:3`], timing: "shadow", instructions: [tokenOr("attachment", [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "Discard", target: { kind: "picked" } }], { kind: "canPick", pick: { type: "attachment", control: "you" } })] },

  // Hankering Hobbit.
  { id: `${HANKERING}:constant:1`, cardCode: HANKERING, lines: [`${HANKERING}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attackedByHitPoints", amount: 1, ...WHILE, target: "self" }] },
  {
    id: `${HANKERING}:whenRevealed:1`,
    cardCode: HANKERING,
    lines: [`${HANKERING}:A:2`],
    timing: "whenRevealed",
    instructions: [{ verb: "PiesAttackForFood" }],
  },

  // Waymeet Market.
  { id: `${MARKET}:forced:1`, cardCode: MARKET, lines: [`${MARKET}:A:2`], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "PiesExchangeFood" }] },

  // Protector of the Pies: a Title and Condition attachment on a hero that takes the next Food token discard.
  { id: `${PROTECTOR}:constant:1`, cardCode: PROTECTOR, lines: [`${PROTECTOR}:A:1`], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Title" }, { verb: "CountsAs", cardType: "attachment", trait: "Condition" }, { verb: "ModifyStat", stat: "cannotHaveRestricted", amount: 1, ...WHILE, target: "host" }, { verb: "ModifyStat", stat: "piesFoodShield", amount: 1, ...WHILE, target: "host" }] },
  {
    id: `${PROTECTOR}:whenRevealed:1`,
    cardCode: PROTECTOR,
    lines: [`${PROTECTOR}:A:2`],
    timing: "whenRevealed",
    // The first player breaks a tie (rr.first-player): a Choose of one option runs for that player without asking.
    instructions: [{ verb: "Choose", who: "firstPlayer", options: [{ id: "attach", instructions: [{ verb: "Pick", pick: { type: "hero", control: "any", fell: "piesMostRestricted" } }, { verb: "AttachSelfToPicked" }, { verb: "DiscardEach", pick: { type: "attachment", control: "any", attachedTo: "host", keyword: "restricted" } }] }] }],
  },

  // East Road Toll. The East Road is the only Road with a Travel effect in this deck.
  {
    id: `${TOLL}:whenRevealed:1`,
    cardCode: TOLL,
    lines: [`${TOLL}:A:1`],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [{
          verb: "Choose",
          who: "actor",
          options: [
            { id: "hero", requires: { kind: "canPick", pick: { type: "hero", control: "you", minResources: 1 } }, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", minResources: 1 } }, { verb: "DiscardResources", amount: 1, target: "picked" }] },
            { id: "food", instructions: [LOSE_MINE] },
          ],
        }],
      },
      { verb: "ModifyStat", stat: "piesNoRoadTravel", amount: 1, until: "endOfRound", target: "table" },
    ],
  },
  { id: `${TOLL}:shadow:1`, cardCode: TOLL, lines: [`${TOLL}:A:2`], timing: "shadow", instructions: [tokenOr("exhaust", [{ verb: "Pick", pick: MY_READY_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }], { kind: "canPick", pick: MY_READY_CHARACTER })] },

  // Stage 1, It's for the Party! The stage's set-aside cards and The East Road are placed by the scenario's piles.
  {
    id: `${STAGE_1}:setup:1`,
    cardCode: STAGE_1,
    lines: [`${STAGE_1}:A:1`],
    timing: "setup",
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", type: "enemy", code: RASCALS, to: "engaged", deckOnly: true }, { verb: "PiesTakeFood", tokens: 5 }] },
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  { id: `${STAGE_1}:constant:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:1`], timing: "constant", instructions: [{ verb: "Time", amount: 5 }] },
  // The quest events are queued once for each player: the first player's copy resolves (a tie is neither, rr.step-3-4).
  { id: `${STAGE_1}:forced:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:2`], timing: "forced", trigger: "questSucceeded", condition: firstPlayer, instructions: [{ verb: "RevealEncounter" }] },
  {
    id: `${STAGE_1}:forced:2`,
    cardCode: STAGE_1,
    lines: [`${STAGE_1}:B:3`],
    timing: "forced",
    trigger: "questFailed",
    condition: firstPlayer,
    instructions: [
      { verb: "PiesLoseFood", who: "each" },
      { verb: "Pick", pick: { type: "card", control: "any", stagingOnly: true, playerCard: false } },
      { verb: "MoveEncounterCard", card: "picked", to: "discard" },
    ],
  },
  // "At the beginning of the round, if there are no time tokens here, advance" (mec108.time-x; the card wins on the moment).
  { id: `${STAGE_1}:forced:3`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:4`], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "all", conditions: [{ kind: "phase", is: "Resource" }, EMPTY_FOOD] }, instructions: [{ verb: "AdvanceStage" }] },

  // Stage 2, Hobbiton Bakery.
  { id: `${STAGE_2}:whenRevealed:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:A:1`], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "PiesRefillFood", to: 5 }] },
  { id: `${STAGE_2}:whenRevealed:2`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:1`], timing: "whenRevealed", instructions: [{ verb: "MakeSetAsideActive", code: TREE }] },
  // Stage 2B's loss is a flag the Food funnel reads; it is set by a When Revealed record so that the loop of side A does not lose by itself.
  { id: `${STAGE_2}:whenRevealed:3`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:2`], timing: "whenRevealed", instructions: [{ verb: "ModifyStat", stat: "piesFoodLossLoses", amount: 1, until: "endOfGame", target: "table" }] },
  { id: `${STAGE_2}:forced:1`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:2`], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
