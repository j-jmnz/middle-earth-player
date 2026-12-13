import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The treacheries (501016, 501017, 501043 to 501049) and the three side quests (501050 to 501052) of The Nine are Abroad. Readings: docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Cards between regions, Triggering a shadow effect, Moving between regions).
const WHILE = { until: "whileSourceInPlay" } as const;
const ALWAYS: Condition = { kind: "count", pick: { type: "hero", control: "any" }, min: 0 };
const ERIADOR = "501005";
const MIRKWOOD = "501006";
const ENEDWAITH = "501007";
const ROHAN = "501008";
const ARNOR = "501002";
const RHOVANION = "501003";
const HARLINDON = "501004";
const GONDOR = "501010";
const EACH_PLAYER = (instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const SELF_SHADOW_FOR_EACH: Instruction = EACH_PLAYER([{ verb: "ResolveShadowEffect", of: "self", by: "actor" }]);
const STAGE_ONE: Condition = { kind: "stageIsCurrent", code: "501011" };
const NOT_STAGE_ONE: Condition = { kind: "not", condition: STAGE_ONE };
// A treachery that stays on the map ("place between ... Cannot be canceled"): it lies on the border and stays in the staging area, where its Forced effect hears the move of the group.
const placedBetween = (code: string, a: string, b: string): Effect => ({ id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:2`], timing: "whenRevealed", uncancelable: ALWAYS, instructions: [{ verb: "PlaceOnRegion", where: { between: [a, b] } }, { verb: "MoveEncounterCard", card: "self", to: "staging" }] });
// "<Card> cannot be chosen as the current quest during the quest phase unless your current region is X".
const onlyAtRegion = (code: string, line: string, region: string): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", condition: { kind: "not", condition: { kind: "currentRegionIs", code: region } }, instructions: [{ verb: "ModifyStat", stat: "cannotBeCurrentQuest", amount: 1, ...WHILE, target: "self" }] });

export const TREACHERY_RECORDS: readonly Effect[] = [
  // 501016 Nameless Fear and 501017 Birds of Ill Omen (Surge). When Revealed: placed between two regions, cannot be canceled. Forced: after the group moves between them, Nameless Fear goes to the victory display and 5 damage goes on 1 hero; Birds of Ill Omen triggers doomed 2.
  placedBetween("501016", ERIADOR, MIRKWOOD),
  { id: "501016:forced:1", cardCode: "501016", lines: ["501016:A:3"], timing: "forced", trigger: "groupMoved", condition: { kind: "movedBetween" }, instructions: [{ verb: "AddSourceToVictory" }, { verb: "Pick", pick: { type: "hero", control: "any", who: "firstPlayer" } }, { verb: "DamageCard", amount: 5, target: "picked" }] },
  placedBetween("501017", ENEDWAITH, ROHAN),
  { id: "501017:forced:1", cardCode: "501017", lines: ["501017:A:3"], timing: "forced", trigger: "groupMoved", condition: { kind: "movedBetween" }, instructions: [{ verb: "Doomed", amount: 2 }] },

  // 501043 Heal 1 damage from each character that shares a Trait with the current region; 1 damage to each exhausted one that does not. Rumor: each player deals 3 damage among their characters and places 1 token on their current region.
  { id: "501043:whenRevealed:1", cardCode: "501043", lines: ["501043:A:1"], timing: "whenRevealed", instructions: [{ verb: "Each", pick: { type: "character", control: "any", regionTrait: "shares" }, instructions: [{ verb: "Heal", amount: 1, target: "picked" }] }, { verb: "Each", pick: { type: "character", control: "any", state: "exhausted", regionTrait: "lacks" }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] },
  { id: "501043:triggered:1", cardCode: "501043", lines: ["501043:A:2"], timing: "triggered", trigger: "rumorChosen", instructions: [EACH_PLAYER([{ verb: "AssignDamage", amount: 3, pick: MY_CHARACTER }, { verb: "PlaceRegionTokens", amount: 1, where: "current" }])] },

  // 501044 The Nine are Abroad (Surge). When Revealed: each player chooses 1 damage to a character they control or 1 threat; then it goes to the victory display. Shadow: its When Revealed effect resolves.
  {
    id: "501044:whenRevealed:1",
    cardCode: "501044",
    lines: ["501044:A:2"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "damage", requires: { kind: "canPick", pick: MY_CHARACTER }, instructions: [{ verb: "Pick", pick: MY_CHARACTER }, { verb: "DamageCard", amount: 1, target: "picked" }] }, { id: "threat", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] }] }]),
      { verb: "AddSourceToVictory" },
    ],
  },
  { id: "501044:shadow:1", cardCode: "501044", lines: ["501044:A:3"], timing: "shadow", instructions: [{ verb: "ResolveWhenRevealed", card: "self" }] },

  // 501045 to 501048 (Doomed 1, Black Speech). When Revealed: each player resolves the card's shadow effect. 501045: for each attachment you control, exhaust it, discard it or deal 1 damage to its attached character. 501046: raise your threat by 2. 501047: engage a non-unique enemy on another region, or
  // discard the top 3 cards of the encounter deck and engage the topmost non-unique enemy in its discard pile. 501048: exhaust 1 character you control; your characters cannot be readied by player card effects this round.
  ...["501045", "501046", "501047", "501048"].map((code): Effect => ({ id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:2`], timing: "whenRevealed", instructions: [SELF_SHADOW_FOR_EACH] })),
  {
    id: "501045:shadow:1",
    cardCode: "501045",
    lines: ["501045:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Each", pick: { type: "attachment", control: "you" }, instructions: [{ verb: "Choose", who: "actor", options: [{ id: "exhaust", instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] }, { id: "discard", instructions: [{ verb: "Discard", target: { kind: "picked" } }] }, { id: "damage", instructions: [{ verb: "DamageHostOfPicked", amount: 1 }] }] }] }],
  },
  { id: "501046:shadow:1", cardCode: "501046", lines: ["501046:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor" }] },
  {
    id: "501047:shadow:1",
    cardCode: "501047",
    lines: ["501047:A:3"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "engage", requires: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true, stagingOnly: true, nonUnique: true, offCurrentRegion: true } }, instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, stagingOnly: true, nonUnique: true, offCurrentRegion: true } }, { verb: "Engage", target: "picked" }] },
          { id: "discard", instructions: [{ verb: "DiscardEncounterTop", count: 3 }, { verb: "Pick", pick: { type: "enemy", control: "any", from: "encounterDiscard", topmost: true, nonUnique: true } }, { verb: "MoveEncounterCard", card: "picked", to: "engaged" }] },
        ],
      },
    ],
  },
  {
    id: "501048:shadow:1",
    cardCode: "501048",
    lines: ["501048:A:3"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: { ...MY_CHARACTER, state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "ModifyStat", stat: "cannotReadyByPlayerCard", amount: 1, until: "endOfRound", holders: MY_CHARACTER }],
  },

  // 501049 Lost in Goblin Town. When Revealed: attached to a hero, lying between Arnor and Rhovanion. It counts as a Condition attachment: the hero cannot quest, attack, defend or ready and its text box is blank but for Traits. Response: after the players move between Arnor and Rhovanion, it goes to the victory display.
  { id: "501049:whenRevealed:1", cardCode: "501049", lines: ["501049:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachSelf", to: { kind: "hero" } }, { verb: "PlaceOnRegion", where: { between: [ARNOR, RHOVANION] } }] },
  {
    id: "501049:constant:1",
    cardCode: "501049",
    lines: ["501049:A:1"],
    timing: "constant",
    instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }, ...(["cannotQuest", "cannotAttack", "cannotDefend", "cannotReady", "blankText"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, ...WHILE, target: "host" as const }))],
  },
  { id: "501049:response:1", cardCode: "501049", lines: ["501049:A:1"], timing: "response", trigger: "groupMoved", anyPlayer: true, condition: { kind: "movedBetween" }, instructions: [{ verb: "AddSourceToVictory" }] },

  // 501050 Charter the Dream-chaser (Surge). Cannot be the current quest unless the current region is Harlindon; lies west of Harlindon. Forced when defeated: the group moves to another Coastland region; on stage 1 a token goes on it, otherwise 4 progress go on a location there.
  onlyAtRegion("501050", "501050:A:2", HARLINDON),
  { id: "501050:whenRevealed:1", cardCode: "501050", lines: ["501050:A:3"], timing: "whenRevealed", instructions: [{ verb: "PlaceOnRegion", where: { beside: { code: HARLINDON, side: "west" } } }] },
  {
    id: "501050:response:1",
    cardCode: "501050",
    lines: ["501050:A:4"],
    timing: "response",
    trigger: "questDefeating",
    anyPlayer: true,
    instructions: [
      { verb: "MoveCurrentRegion", to: { trait: "Coastland" } },
      { verb: "PlaceRegionTokens", amount: 1, where: "current", when: STAGE_ONE },
      { verb: "Pick", pick: { type: "location", control: "any", staging: true, onCurrentRegion: true }, when: NOT_STAGE_ONE },
      { verb: "PlaceProgressOn", amount: 4, target: "picked", when: NOT_STAGE_ONE },
    ],
  },

  // 501051 Mordor (Surge). Not a map region: cannot be the current quest unless the current region is Gondor; lies east of Gondor. Black Speech card effects cannot be canceled. Forced: at the end of the round each player's threat rises by 1.
  onlyAtRegion("501051", "501051:A:2", GONDOR),
  { id: "501051:constant:2", cardCode: "501051", lines: ["501051:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "blackSpeechUncancelable", amount: 1, ...WHILE, target: "table" }] },
  { id: "501051:whenRevealed:1", cardCode: "501051", lines: ["501051:A:4"], timing: "whenRevealed", instructions: [{ verb: "PlaceOnRegion", where: { beside: { code: GONDOR, side: "east" } } }] },
  { id: "501051:forced:1", cardCode: "501051", lines: ["501051:A:5"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },

  // 501052 Rhûn (Surge). Not a map region: cannot be the current quest unless the current region is Rohan; lies east of Rohan. Forced: at the end of the round the top card of the encounter deck is discarded; a non-unique enemy is revealed.
  onlyAtRegion("501052", "501052:A:2", ROHAN),
  { id: "501052:whenRevealed:1", cardCode: "501052", lines: ["501052:A:3"], timing: "whenRevealed", instructions: [{ verb: "PlaceOnRegion", where: { beside: { code: ROHAN, side: "east" } } }] },
  {
    id: "501052:forced:1",
    cardCode: "501052",
    lines: ["501052:A:4"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "DiscardEncounterTop", count: 1 }, { verb: "Pick", pick: { type: "enemy", control: "any", from: "encounterDiscard", topmost: true, nonUnique: true, looked: true } }, { verb: "RevealCard", card: "picked" }],
  },
];
