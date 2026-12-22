import type { Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";
import { consideredEngaged } from "../considered-engaged.ts";

// Records for Secrets of the Old Forest (fell-summer cycle part 3, no campaign card). Every line is read from the scan ledger (data/printed/); a line a template already writes (pnpm data build) needs no record here.
// The readings: docs/scenarios/fell-summer/secrets-of-the-old-forest.md.
// Rules: rr.engaged, faq.enemy-attacks-outside-combat, rr.attachment-cards, rr.quest-advancement, rr.forced.
const POPLAR = "Grey Lady Poplar";
const STAGE = { stage: true } as const;
const ACTIVE_UNIQUE_NOT: PickSpec = { type: "location", control: "any", nonUnique: true };
const STAGED_LOCATIONS: PickSpec = { type: "location", control: "any", stagingOnly: true };
const ENGAGED_LOCATION: PickSpec = { type: "enemy", control: "any", engaged: "you", fell: "oldforestLocation" };
const MY_HERO: PickSpec = { type: "hero", control: "you" };
const MY_ALLY: PickSpec = { type: "ally", control: "you" };
const MY_EVENT: PickSpec = { type: "card", control: "you", from: "hand", cardType: "event" };
const MY_ATTACHMENT: PickSpec = { type: "attachment", control: "you" };
const DEFENDER_PLAYER_ATTACHMENT: PickSpec = { type: "attachment", control: "any", controlled: true, attachedTo: "defender" };
const CONDITION_ATTACHMENT: PickSpec = { type: "attachment", control: "any", trait: "Condition" };
const WOUNDED_HERO: PickSpec = { type: "hero", control: "any", damaged: true };
const ANY_LOCATION: PickSpec = { type: "location", control: "any" };
const SIDE_QUEST: PickSpec = { type: "card", control: "any", sideQuest: true, stagingOnly: true };

type Inner = Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"];
const eachPlayer = (instructions: Inner): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });
/** Picks one card that matches and does `then` to it; nothing for a player with none. */
const chosen = (pick: PickSpec, then: (when: { kind: "canPick"; pick: PickSpec }) => Inner[number]): Inner => {
  const when = { kind: "canPick", pick } as const;
  return [{ verb: "Pick", pick, when }, then(when)];
};

// "Forced: At the end of the round, if this location is in the staging area, ..." (307084 to 307090).
const atRoundEnd = (code: string, line: number, instructions: Instruction[]): Effect => ({
  id: `${code}:forced:${line}`, cardCode: code, lines: [`${code}:A:${line}`], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "staging" }, instructions,
});
// "Forced: When this location attacks, ..." (faq.enemy-attacks-outside-combat: an attack in the combat phase or outside it).
const whenAttacks = (code: string, line: number, instructions: Instruction[]): Effect => ({ id: `${code}:forced:${line}`, cardCode: code, lines: [`${code}:A:${line}`], timing: "forced", trigger: "attacks", subject: "self", instructions });
const shadow = (code: string, line: number, instructions: Instruction[]): Effect => ({ id: `${code}:shadow:1`, cardCode: code, lines: [`${code}:A:${line}`], timing: "shadow", instructions });
// A character declared as a defender against this enemy (`other` is the attacker).
const againstThis = (code: string, line: number, instructions: Instruction[]): Effect => ({
  id: `${code}:forced:${line}`, cardCode: code, lines: [`${code}:A:${line}`], timing: "forced", trigger: "declaredDefender", subject: { type: "character", control: "any" },
  condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", isSource: true } }, instructions,
});

// "When a non-unique active location is explored, attach it to the set-aside Grey Lady Poplar. If there are at least N attachments, advance" (307103:B:2, 307104:B:3).
const attach = (code: string, line: number, advanceAt: number): Effect => ({
  id: `${code}:forced:1`, cardCode: code, lines: [`${code}:B:${line}`], timing: "forced", trigger: "activeExplored", subject: ACTIVE_UNIQUE_NOT,
  instructions: [{ verb: "OldforestAttachExplored", to: POPLAR, advanceAt }],
});
const mustTravel = (code: string, line: number): Effect => ({
  id: `${code}:constant:${line}`, cardCode: code, lines: [`${code}:B:${line}`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "mustTravel", amount: 1, until: "whileSourceInPlay", target: "table" }],
});

// "While attached to a location, counts as a Condition attachment with the text: ..." (307092:A:2, 307095:A:2), and "When Revealed: Attach to the non-active location in play with the lowest (highest) Threat."
const marks = (code: string, stat: "threat" | "questPoints", amount: number, rank: "lowestThreat" | "highestThreat"): Effect[] => [
  {
    id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:2`], timing: "constant", condition: { kind: "matches", card: "host", pick: ANY_LOCATION },
    instructions: [
      { verb: "CountsAs", cardType: "attachment", trait: "Condition" },
      { verb: "ModifyStat", stat: "cannotBecomeActive", amount: 1, until: "whileSourceInPlay", target: "host" },
      { verb: "ModifyStat", stat, amount, until: "whileSourceInPlay", target: "host" },
    ],
  },
  {
    id: `${code}:whenRevealed:1`, cardCode: code, lines: [`${code}:A:3`], timing: "whenRevealed",
    instructions: chosen({ type: "location", control: "any", fell: "oldforestNotActive", [rank]: true, who: "firstPlayer" }, (when) => ({ verb: "AttachSelfToPicked", when })),
  },
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 307080 Grey Lady Poplar. "Immune to player card effects" is the printed keyword; X is its quest points.
  { id: "307080:constant:1", cardCode: "307080", lines: ["307080:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 20 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "307080:constant:2", cardCode: "307080", lines: ["307080:A:2"], timing: "constant", instructions: [{ verb: "OldforestGainsAttachedText", trait: "Forest" }] },

  // 307081 The Living Woods.
  { id: "307081:constant:1", cardCode: "307081", lines: ["307081:A:1"], timing: "constant", instructions: [{ verb: "OldforestEnemyLocations" }] },
  {
    id: "307081:forced:1", cardCode: "307081", lines: ["307081:A:2"], timing: "forced", trigger: "activeExplored", subject: ANY_LOCATION,
    condition: { kind: "not", condition: { kind: "less", left: { players: true }, right: { count: STAGED_LOCATIONS } } },
    instructions: [{ verb: "DiscardUntil", type: "location" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" }],
  },

  // 307082 Farmer Maggot (Surge is its keyword).
  { id: "307082:constant:1", cardCode: "307082", lines: ["307082:A:2"], timing: "constant", instructions: [{ verb: "ControlledBy", who: "firstPlayer", card: "self", intoPlay: true, follows: true }] },
  {
    id: "307082:action:1", cardCode: "307082", lines: ["307082:A:3"], timing: "action", cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: { type: "character", control: "you" } },
    instructions: [{ verb: "Pick", pick: { type: "character", control: "you" } }, { verb: "Heal", amount: 1, target: "picked" }, { verb: "Ready", target: "picked", when: { kind: "matches", card: "picked", pick: { type: "character", control: "any", trait: "Creature" } } }],
  },

  // 307083 Old Man Willow. The allies are not attachments: each lies facedown under it, out of play (rr.attachment-cards is not read for them). Destroyed or discarded unexplored, they go to their owners' discard piles.
  { id: "307083:forced:1", cardCode: "307083", lines: ["307083:A:1"], timing: "forced", trigger: "encounterEnteredPlay", subject: "self", instructions: [eachPlayer(chosen(MY_ALLY, (when) => ({ verb: "OldforestHoldAlly", when })))] },
  { id: "307083:forced:2", cardCode: "307083", lines: ["307083:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "subjectExplored" }, instructions: [{ verb: "OldforestReturnAllies" }] },
  { id: "307083:forced:3", cardCode: "307083", lines: ["307083:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", condition: { kind: "not", condition: { kind: "subjectExplored" } }, instructions: [{ verb: "OldforestReturnAllies", discard: true }] },
  shadow("307083", 3, chosen(MY_ALLY, (when) => ({ verb: "Discard", target: { kind: "picked" }, when }))),

  // 307084 Withywindle Valley.
  atRoundEnd("307084", 1, [eachPlayer([{ verb: "RaiseThreat", amount: 1 }])]),
  whenAttacks("307084", 2, [{ verb: "RaiseThreat", amount: 1 }]),

  // 307085 Sea of Trees.
  atRoundEnd("307085", 1, [eachPlayer(chosen({ ...MY_HERO, hasResources: true }, (when) => ({ verb: "DiscardResources", amount: 1, target: "picked", when })))]),
  whenAttacks("307085", 2, [
    { verb: "MoveEncounterCard", card: "deckTop", to: "discard", when: { kind: "not", condition: { kind: "less", left: { players: true }, right: { count: STAGED_LOCATIONS } } } },
    { verb: "MoveEncounterCard", card: "picked", to: "staging", when: { kind: "matches", card: "picked", pick: ANY_LOCATION } },
  ]),

  // 307086 Pines and Firs.
  atRoundEnd("307086", 1, [eachPlayer(chosen({ type: "character", control: "you", state: "ready" }, (when) => ({ verb: "Exhaust", target: { kind: "picked" }, when })))]),
  whenAttacks("307086", 2, [{ verb: "ModifyStat", stat: "attack", amount: { count: ENGAGED_LOCATION }, until: "endOfAttack", target: "self" }]),
  shadow("307086", 3, [{ verb: "Choose", who: "actor", options: [
    { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }] },
    { id: "again", instructions: [{ verb: "ImmediateAttack", afterThis: true }] },
  ] }]),

  // 307087 Oaks and Ashes.
  atRoundEnd("307087", 1, chosen({ ...MY_ALLY, who: "firstPlayer" }, (when) => ({ verb: "DamageCard", amount: STAGE, target: "picked", when }))),
  whenAttacks("307087", 2, chosen(MY_ALLY, (when) => ({ verb: "DamageCard", amount: STAGE, target: "picked", when }))),

  // 307088 Choking Brambles.
  atRoundEnd("307088", 1, [eachPlayer(chosen(MY_HERO, (when) => ({ verb: "DamageCard", amount: 1, target: "picked", when })))]),
  againstThis("307088", 2, [{ verb: "DamageCard", amount: 1, target: "subject" }]),
  shadow("307088", 3, [{ verb: "AssignDamage", amount: STAGE, pick: { type: "character", control: "you" } }]),

  // 307089 Nameless Tree.
  atRoundEnd("307089", 1, [eachPlayer(chosen(MY_EVENT, (when) => ({ verb: "DiscardPicked", when })))]),
  whenAttacks("307089", 2, chosen(MY_EVENT, (when) => ({ verb: "DiscardPicked", when }))),
  shadow("307089", 3, [{ verb: "ModifyStat", stat: "attack", amount: STAGE, until: "endOfAttack", target: "attacker" }]),

  // 307090 Willow Scion.
  atRoundEnd("307090", 1, chosen({ ...MY_ATTACHMENT, who: "firstPlayer" }, (when) => ({ verb: "Discard", target: { kind: "picked" }, when }))),
  againstThis("307090", 2, chosen(DEFENDER_PLAYER_ATTACHMENT, (when) => ({ verb: "Discard", target: { kind: "picked" }, when }))),

  // 307091 Old Tom Bombadil (Surge is its keyword).
  {
    id: "307091:whenRevealed:1", cardCode: "307091", lines: ["307091:A:2"], timing: "whenRevealed",
    instructions: [
      { verb: "Choose", who: "firstPlayer", options: [
        { id: "heal", requires: { kind: "canPick", pick: WOUNDED_HERO }, instructions: [{ verb: "Each", pick: WOUNDED_HERO, instructions: [{ verb: "Heal", amount: 1, target: "picked" }] }] },
        { id: "condition", requires: { kind: "canPick", pick: CONDITION_ATTACHMENT }, instructions: [{ verb: "Pick", pick: { ...CONDITION_ATTACHMENT, who: "firstPlayer" } }, { verb: "Discard", target: { kind: "picked" } }] },
        { id: "location", requires: { kind: "canPick", pick: ANY_LOCATION }, instructions: [{ verb: "Pick", pick: { ...ANY_LOCATION, who: "firstPlayer" } }, { verb: "PlaceProgressOn", amount: 10, target: "picked" }] },
        { id: "sideQuest", requires: { kind: "canPick", pick: SIDE_QUEST }, instructions: [{ verb: "Pick", pick: { ...SIDE_QUEST, who: "firstPlayer" } }, { verb: "PlaceProgressOnQuestCard", amount: 10 }] },
      ] },
      { verb: "AddSourceToVictory" },
    ],
  },
  shadow("307091", 3, [{ verb: "ResolveWhenRevealed", card: "self" }]),

  // 307092 Claw Marks, 307095 Wolf Tracks (Surge is their keyword).
  ...marks("307092", "threat", 2, "lowestThreat"),
  ...marks("307095", "questPoints", 10, "highestThreat"),

  // 307093 Swaying Without Wind (Surge is its keyword; a template writes its Shadow line).
  { id: "307093:whenRevealed:1", cardCode: "307093", lines: ["307093:A:2"], timing: "whenRevealed", instructions: [{ verb: "OldforestActiveAttacks" }] },

  // 307094 Song of Sleep.
  {
    id: "307094:constant:1", cardCode: "307094", lines: ["307094:A:1"], timing: "constant", condition: { kind: "matches", card: "host", pick: { type: "hero", control: "any" } },
    instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }, { verb: "ModifyStat", stat: "doesNotReady", amount: 1, until: "whileSourceInPlay", target: "host" }],
  },
  {
    id: "307094:whenRevealed:1", cardCode: "307094", lines: ["307094:A:2"], timing: "whenRevealed",
    instructions: [{ verb: "AttachSelf", to: { kind: "hero", control: "firstPlayer" } }, { verb: "Each", pick: { type: "hero", control: "any", committed: true, hasAttachment: { names: ["Song of Sleep"] } }, instructions: [{ verb: "RemoveFromQuest" }] }],
  },
  shadow("307094", 3, chosen({ ...MY_HERO, state: "ready" }, (when) => ({ verb: "Exhaust", target: { kind: "picked" }, when }))),

  // 307096 Ill Will of the Wood (Surge is its keyword).
  { id: "307096:constant:1", cardCode: "307096", lines: ["307096:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: ANY_LOCATION }] },

  // Stage 1 (307103). The set-aside Poplar and The Living Woods are placed by the scenario's piles; each player then adds a different non-unique location.
  { id: "307103:setup:1", cardCode: "307103", lines: ["307103:A:1"], timing: "setup", instructions: [eachPlayer([{ verb: "SearchMove", type: "location", to: "staging", nonUnique: true, different: true, deckOnly: true }]), { verb: "ShuffleEncounterDeck" }] },
  mustTravel("307103", 1),
  attach("307103", 2, 2),

  // Stage 2 (307104).
  {
    id: "307104:whenRevealed:1", cardCode: "307104", lines: ["307104:A:1"], timing: "whenRevealed",
    instructions: [
      { verb: "EndPhase" },
      { verb: "ShuffleEncounterDiscard" },
      eachPlayer([
        { verb: "DiscardUntil", type: "location", nonUnique: true, when: { kind: "not", condition: { kind: "canPick", pick: ENGAGED_LOCATION } } },
        { verb: "MoveEncounterCard", card: "picked", to: "engaged", when: { kind: "not", condition: { kind: "canPick", pick: ENGAGED_LOCATION } } },
      ]),
    ],
  },
  {
    id: "307104:constant:1", cardCode: "307104", lines: ["307104:B:1"], timing: "constant",
    instructions: (["engagedWithFirst", "engagedFromActive"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, until: "whileSourceInPlay" as const, holders: { type: "location" as const, control: "any" as const, active: true } })),
  },
  mustTravel("307104", 2),
  { ...attach("307104", 3, 4), id: "307104:forced:1" },

  // Stage 3 (307105).
  { id: "307105:whenRevealed:1", cardCode: "307105", lines: ["307105:A:1"], timing: "whenRevealed", instructions: [{ verb: "EndPhase" }, { verb: "ShuffleEncounterDiscard" }, { verb: "MakeSetAsideActive", code: "307080" }] },
  {
    id: "307105:constant:1", cardCode: "307105", lines: ["307105:B:1"], timing: "constant",
    instructions: [...consideredEngaged({ type: "location", control: "any", names: [POPLAR] }), { verb: "ModifyStat", stat: "engagedFromActive", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", names: [POPLAR] } }],
  },
  { id: "307105:constant:2", cardCode: "307105", lines: ["307105:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: -20, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, nonUnique: true } }] },
  {
    id: "307105:forced:1", cardCode: "307105", lines: ["307105:B:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "phase", is: "Combat" },
    instructions: [eachPlayer([{ verb: "Each", pick: { type: "enemy", control: "any", engaged: "you", nonUnique: true }, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }])],
  },
  { id: "307105:forced:2", cardCode: "307105", lines: ["307105:B:3"], timing: "forced", trigger: "activeExplored", subject: { type: "location", control: "any", names: [POPLAR] }, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
