import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// Records for the shared encounter sets of the Fell Summer cycle (Distractions, Drawing Attention, Wolves, Wolf-cult, Ruffians, Shire's Edge; 307024 to 307048). Ledger: data/printed/fell-summer.json; readings in docs/scenarios/fell-summer.md (Shared encounter sets).
// Rules: rr.reveal, rr.shadow-effects, rr.forced, alep.last-gasp, faq.additional-attacks, rr.guarded, rr.modifiers (data/rules/entries.json).

type OptionInstructions = Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"];

const CHARACTER = { type: "character", control: "you" } as const satisfies PickSpec;
const ACTIVE = { type: "location", control: "any", active: true } as const satisfies PickSpec;
const HAS_ACTIVE = { kind: "count", pick: ACTIVE, min: 1 } as const;
const NO_ACTIVE = { kind: "not", condition: HAS_ACTIVE } as const;
const ATTACKING = { type: "enemy", control: "any", staging: true, attackingEnemy: true } as const satisfies PickSpec;
const DISTRACTING = { type: "location", control: "any", trait: "Distracting" } as const satisfies PickSpec;
const WOLVES = { type: "enemy", control: "any", staging: true, trait: "Wolf" } as const satisfies PickSpec;
const TENS = { threat: "tens" } as const;
// Droppin' Eaves: 1 more progress falls short of its quest points, or reaches them.
const SHORT_STILL = { kind: "less", left: { stat: "progress", of: "self", plus: 1 }, right: { stat: "questPoints", of: "self" } } as const;
const DEFEATED_NOW = { kind: "not", condition: SHORT_STILL } as const;

// "Sleepy Hillside gets +2 quest points for each resource token on it", with its two Distractions twins.
const moreQuest = (code: string): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { stat: "resources", of: "self", times: 2 }, until: "whileSourceInPlay", target: "self" }] });

// "After ~ becomes the active location, each player may choose to place 1 resource token on it to ...": each player in turn, and only when it would change something for him (`requires`).
const distract = (code: string, requires: Condition, then: OptionInstructions, offered?: Condition): Effect => ({
  id: `${code}:response:1`,
  cardCode: code,
  lines: [`${code}:A:2`],
  timing: "response",
  trigger: "becameActive",
  subject: "self",
  // An encounter card's Response is offered only while some player has something to gain (docs/agents/effect-authoring.md, "An optional ability that can change nothing").
  ...(offered ? { condition: offered } : {}),
  instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "pay", requires, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "self" }, ...then] }, { id: "pass", instructions: [] }] }] }],
});

// Brandy-stream, Buckland Homestead, Watchful Wood: "After ~ is explored, add it to the first player's play area facedown...".
const keepShadow = (code: string): Effect => ({ id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:1`], timing: "forced", trigger: "locationExplored", subject: "self", instructions: [{ verb: "KeepForShadow" }] });

// "After ~ attacks, if there is a shadow card dealt to it with the <type> card type, reveal that <type>. (Limit once per round.)"
const revealShadow = (code: string, type: "location" | "enemy" | "treachery"): Effect => ({
  id: `${code}:forced:1`,
  cardCode: code,
  lines: [`${code}:A:1`],
  timing: "forced",
  trigger: "attackResolved",
  subject: "self",
  limit: "oncePerRound",
  condition: { kind: "fell", is: "sharedShadowType", name: type },
  instructions: [{ verb: "PickShadowOf", cardType: type }, { verb: "RevealCard" }],
});

// A stat that is X = the Threat of the active location, 1 with none.
const activeX = (code: string, line: number, stat: "threat" | "attack" | "defense" | "archery"): Effect[] => [
  { id: `${code}:constant:1`, cardCode: code, lines: [`${code}:A:${line}`], timing: "constant", condition: HAS_ACTIVE, instructions: [{ verb: "ModifyStat", stat, amount: { stat: "threat", of: "activeLocation" }, until: "whileSourceInPlay", target: "self" }] },
  { id: `${code}:constant:2`, cardCode: code, lines: [`${code}:A:${line}`], timing: "constant", condition: NO_ACTIVE, instructions: [{ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", target: "self" }] },
];

const lastGasp = (code: string, line: number, instructions: readonly Instruction[], n = 1): Effect => ({ id: `${code}:forced:${n}`, cardCode: code, lines: [`${code}:A:${line}`], timing: "forced", trigger: "lastGasp", subject: "self", instructions: [...instructions] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 307024 Drawing Attention: each player raises their threat by 6 less its tens digit. Shadow: 1, and 1 more while below 40.
  { id: "307024:whenRevealed:1", cardCode: "307024", lines: ["307024:A:1"], timing: "whenRevealed", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RaiseThreat", amount: { threat: "tens", times: -1, plus: 6 }, who: "actor" }] }] },
  { id: "307024:shadow:1", cardCode: "307024", lines: ["307024:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }, { verb: "RaiseThreat", amount: 1, who: "actor", when: { kind: "not", condition: { kind: "threat", min: 40 } } }] },

  // 307025 Get Off the Road!: each player deals the tens digit of their threat among their characters. Shadow: as many as the enemies engaged with the player.
  { id: "307025:whenRevealed:1", cardCode: "307025", lines: ["307025:A:1"], timing: "whenRevealed", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "AssignDamage", amount: TENS, pick: CHARACTER }] }] },
  { id: "307025:shadow:1", cardCode: "307025", lines: ["307025:A:2"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: { count: { type: "enemy", control: "any", engaged: "you" } }, pick: CHARACTER }] },

  // 307026 Hasty Retreat: the first player discards cards with a combined printed cost of at least the tens digit of their threat.
  { id: "307026:whenRevealed:1", cardCode: "307026", lines: ["307026:A:1"], timing: "whenRevealed", instructions: [{ verb: "DiscardCostAtLeast", amount: TENS }] },

  // 307027 Droppin' Eaves: at the end of the round each threat goes up by 1 and 1 progress is placed here. When that progress would defeat it, each threat goes up by 3 more and it goes to the discard pile, not the victory display.
  {
    id: "307027:forced:1",
    cardCode: "307027",
    lines: ["307027:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "sourceIn", zone: "staging" },
    instructions: [
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RaiseThreat", amount: 3, who: "actor", when: DEFEATED_NOW }] },
      { verb: "MoveEncounterCard", card: "self", to: "discard", when: DEFEATED_NOW },
      { verb: "PlaceProgressOn", amount: 1, target: "self", when: { kind: "all", conditions: [{ kind: "sourceIn", zone: "staging" }, SHORT_STILL] } },
    ],
  },

  // 307028 to 307030, the Distracting locations.
  moreQuest("307028"),
  moreQuest("307029"),
  moreQuest("307030"),
  distract("307028", { kind: "canPick", pick: { type: "hero", control: "you", damaged: true } }, [{ verb: "Each", pick: { type: "hero", control: "you" }, instructions: [{ verb: "Heal", amount: 1, target: "picked" }] }], { kind: "canPick", pick: { type: "hero", control: "any", damaged: true } }),
  distract("307029", { kind: "canPick", pick: { type: "character", control: "you", state: "exhausted" } }, [{ verb: "Pick", pick: { type: "character", control: "you", state: "exhausted" } }, { verb: "Ready", target: "picked" }], { kind: "canPick", pick: { type: "character", control: "any", state: "exhausted" } }),
  distract("307030", { kind: "threat", min: 1 }, [{ verb: "LowerThreat", amount: 2, who: "actor" }]),
  { id: "307028:shadow:1", cardCode: "307028", lines: ["307028:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }] },

  // 307031 We've Got Time!: a token on each Distracting location in play and one more on the active one; surge with none in play. Shadow: 2 tokens on one, or +2 Attack.
  {
    id: "307031:whenRevealed:1",
    cardCode: "307031",
    lines: ["307031:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "not", condition: { kind: "canPick", pick: DISTRACTING } } },
      { verb: "Each", pick: DISTRACTING, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "picked" }] },
      { verb: "Each", pick: { ...DISTRACTING, active: true }, instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "picked" }] },
    ],
  },
  {
    id: "307031:shadow:1",
    cardCode: "307031",
    lines: ["307031:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "tokens", requires: { kind: "canPick", pick: DISTRACTING }, instructions: [{ verb: "Pick", pick: DISTRACTING }, { verb: "PlaceResourceTokens", amount: 2, on: "picked" }] },
          { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker" }] },
        ],
      },
    ],
  },

  // 307032 to 307034, the Shire's Edge locations: the facedown card is dealt as an extra shadow card.
  keepShadow("307032"),
  keepShadow("307033"),
  keepShadow("307034"),
  // Once the attack is over the defender is the frame's "other"; an undefended attack has no defending character.
  { id: "307032:shadow:1", cardCode: "307032", lines: ["307032:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", when: { kind: "undefended", is: false }, instructions: [{ verb: "Heal", amount: 1, target: "other" }] }] },
  { id: "307033:shadow:1", cardCode: "307033", lines: ["307033:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attackPerShadow", amount: 1, until: "endOfAttack", target: "attacker" }] },
  { id: "307034:shadow:1", cardCode: "307034", lines: ["307034:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: { stat: "shadowCards", of: "attacker" }, who: "actor" }] },

  // 307035 to 307039, the Wolves.
  { id: "307035:forced:1", cardCode: "307035", lines: ["307035:A:1"], timing: "forced", trigger: "attackResolved", subject: "self", limit: "oncePerRound", condition: { kind: "shadowBlank" }, instructions: [{ verb: "ImmediateAttack" }] },
  revealShadow("307036", "location"),
  revealShadow("307037", "enemy"),
  revealShadow("307039", "treachery"),
  { id: "307038:constant:1", cardCode: "307038", lines: ["307038:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageFirst", amount: 1, until: "whileSourceInPlay", holders: WOLVES }] },
  { id: "307038:shadow:1", cardCode: "307038", lines: ["307038:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "attacker", when: { kind: "matches", card: "attacker", pick: WOLVES, inPlay: true } }] },

  // 307040 to 307043, the Wolf-cult.
  lastGasp("307040", 1, [{ verb: "RaiseThreat", amount: 1, who: "actor" }, { verb: "DiscardForLastGasp", count: 3 }]),
  { id: "307041:forced:1", cardCode: "307041", lines: ["307041:A:1"], timing: "forced", trigger: "optionallyEngaged", subject: "self", instructions: [{ verb: "ImmediateAttack" }] },
  lastGasp("307041", 2, [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "DamageCard", amount: 2, target: "picked" }], 2),
  { id: "307041:shadow:1", cardCode: "307041", lines: ["307041:A:3"], timing: "shadow", instructions: [{ verb: "Pick", pick: ATTACKING }, { verb: "Delay", until: "endOfPhase", phase: "Combat", subject: "picked", instructions: [{ verb: "AttackActor", anywhere: true, target: "picked" }] }] },
  lastGasp("307042", 1, [{ verb: "DiscardFromDeck", amount: 1, count: { type: "card", control: "any" } }, { verb: "Pick", pick: { type: "card", control: "you", fell: "sharedMatchingDiscarded" } }, { verb: "DiscardPicked" }]),
  { id: "307042:shadow:1", cardCode: "307042", lines: ["307042:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: ATTACKING }, { verb: "Delay", until: "endOfPhase", phase: "Combat", subject: "picked", instructions: [{ verb: "DiscardRandomFromHand", amount: 1, when: { kind: "matches", card: "picked", inPlay: true } }] }] },
  { id: "307043:constant:1", cardCode: "307043", lines: ["307043:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: { type: "enemy", control: "any", other: true, trait: "Wolf-cult", staging: true, fell: "sharedEngagedWithDefender" } }, until: "whileSourceInPlay", target: "self" }] },
  lastGasp("307043", 2, [{ verb: "RevealEncounter" }]),

  // 307044 to 307048, the Ruffians. X is the Threat of the active location, 1 with none.
  ...activeX("307044", 1, "threat"),
  { id: "307044:shadow:1", cardCode: "307044", lines: ["307044:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 2, who: "actor", when: HAS_ACTIVE }, { verb: "RaiseThreat", amount: 4, who: "actor", when: NO_ACTIVE }] },
  ...activeX("307045", 1, "archery"),
  { id: "307045:shadow:1", cardCode: "307045", lines: ["307045:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: HAS_ACTIVE }, { verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "attacker", when: NO_ACTIVE }] },
  ...activeX("307046", 1, "attack"),
  ...activeX("307047", 1, "defense"),
  { id: "307047:whenRevealed:1", cardCode: "307047", lines: ["307047:A:2"], timing: "whenRevealed", instructions: [{ verb: "DiscardUntil", type: "location" }, { verb: "GuardFacedown" }] },
  { id: "307047:forced:1", cardCode: "307047", lines: ["307047:A:2"], timing: "forced", trigger: "leftPlay", subject: "self", instructions: [{ verb: "RevealFacedownGuard" }] },
  {
    id: "307048:constant:1",
    cardCode: "307048",
    lines: ["307048:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any" } },
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: ACTIVE },
    ],
  },
  { id: "307048:whenRevealed:1", cardCode: "307048", lines: ["307048:A:2"], timing: "whenRevealed", instructions: [{ verb: "DiscardUntil", type: "location", when: { kind: "less", left: { count: { type: "location", control: "any", staging: true, stagingOnly: true } }, right: { players: true } } }, { verb: "RevealCard", when: { kind: "matches", card: "picked", pick: { type: "location", control: "any" }, inPlay: false } }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
