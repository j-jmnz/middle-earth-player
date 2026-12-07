import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { copyLine, withCopies } from "../reprint.ts";

// Records for The Horse Lord's Ire (Children of Eorl part 3, fan-made). Every line is read from the scan ledger (data/printed/oaths-of-the-rohirrim.json). The Mount objectives, their claim, mountLost and the
// flags are the eorl family's (src/rules/families/eorl: mount-claim.ts, mount-held.ts, attackers.ts, vast-reads.ts, pick.ts); Guarded (enemy or location) is the objectives family's GuardObjective with `types`. The readings of each line are in
// docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md. The four Rohan locations print the corrected wording of alep.errata.300021 to alep.errata.300024 ("no vast active location"); the Mount rules are alep.faq-300071.
// Rules: alep.vast, alep.errata.300021, alep.errata.300022, alep.errata.300023, alep.errata.300024, alep.faq-300071, wor.guarded-x, emce.guarded-x, rr.guarded, rr.restricted, rr.surge, rr.forced, rr.damage, rr.first-player, rr.travel, rr.active-location (data/rules/entries.json).
const THRUK = "300075";
const STAGE_1 = "300091";
const STAGE_2 = "300092";
const STAGE_3 = "300093";

const EACH_PLAYER = (instructions: readonly Instruction[]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions: instructions as never });
// "None": the count of the pick is 0 (an atom, so `all` can hold it).
const NO_PICK = (pick: PickSpec): Extract<Condition, { kind: "count" }> => ({ kind: "count", pick, max: 0 });
const CAN_PICK = (pick: PickSpec): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick });
const PHASE = (is: "Travel" | "Combat" | "Quest"): Extract<Condition, { kind: "phase" }> => ({ kind: "phase", is });
const NOT_FIRST: Condition = { kind: "not", condition: { kind: "firstPlayer" } };
const PICKED_OUT_OF_PLAY = (type: "location" | "enemy"): Extract<Condition, { kind: "matches" }> => ({ kind: "matches", card: "picked", pick: { type, control: "any" }, inPlay: false });

// The Mount objectives: every one in play, those a hero holds (the players control them), those the current player controls, those in the staging area (loose or guarded, not controlled).
const MOUNT_OBJECTIVE: PickSpec = { type: "objective", control: "any", trait: "Mount" };
const MOUNTS_HELD: PickSpec = { type: "objective", control: "any", controlled: true, trait: "Mount" };
const MOUNTS_YOU: PickSpec = { type: "objective", control: "you", controlled: true, trait: "Mount" };
const MOUNTS_LOOSE: PickSpec = { type: "objective", control: "any", stagingOnly: true, trait: "Mount" };
const HELD_COUNT = { count: MOUNTS_HELD };

// Vast locations (alep.vast), and the active one: "if the active location is vast" is false with no active location (alep.errata.300021).
const VAST_LOCATION: PickSpec = { type: "location", control: "any", vast: true };
const VAST_ACTIVE: PickSpec = { type: "location", control: "any", active: true, vast: true };
const VAST_STAGED: PickSpec = { type: "location", control: "any", stagingOnly: true, vast: true };
const NO_VAST_AT_TRAVEL_END: Condition = { kind: "all", conditions: [PHASE("Travel"), NO_PICK(VAST_ACTIVE)] };

const ALLY_YOU: PickSpec = { type: "ally", control: "you", state: "ready" };
const CHARACTER_YOU: PickSpec = { type: "character", control: "you" };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
const ANY_ENEMY: PickSpec = { type: "enemy", control: "any" };
const ENEMY_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true };
const HOST_IS_ENEMY: Condition = { kind: "matches", card: "host", pick: ANY_ENEMY };
const ATTACKS_ME: Condition = { kind: "matches", card: "attacker", pick: THIS_ENEMY };
const IS_GUARD_SELF: PickSpec = { type: "enemy", control: "any", staging: true, isSource: true, isGuard: true };

// Mount costs and effects: a Mount's Action needs it held by a hero; "exhaust it" is the cost.
const MOUNT_ACTION = (phase: "Combat" | "Quest"): Condition => ({ kind: "all", conditions: [PHASE(phase), { kind: "controlledByPlayers" }] });
const GUARD_OF_SOURCE = (type: "enemy" | "location"): PickSpec => ({ type, control: "any", staging: true, linkedToSource: true });

// "Forced: After <this> leaves play as an explored location, discard cards from the top of the encounter deck until a <type> is discarded. Add that <type> to the staging area."
const FROM_DISCARD_TO_STAGING = (type: "location" | "enemy"): Instruction[] => [
  { verb: "DiscardUntil", type, reshuffle: true },
  { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY(type) },
];

// A Rohan location (300021 to 300024): the Forced effect at the end of the travel phase with no vast active location, and the Shadow effect with one.
const rohan = (code: string, forced: readonly Instruction[], shadow: readonly Instruction[]): Effect[] => [
  { id: `${code}:forced:1`, cardCode: code, lines: [`${code}:A:2`], timing: "forced", trigger: "endOfPhase", condition: NO_VAST_AT_TRAVEL_END, instructions: forced as never },
  { id: `${code}:shadow:1`, cardCode: code, lines: [`${code}:A:3`], timing: "shadow", instructions: shadow as never },
];

// The Mounts' Actions are written with the objective's own name: Flinthoof and Brightmane guarded at Setup, and the Mounts' keywords (Restricted, Guarded) are the printed keywords.
const FLINTHOOF: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Flinthoof"] };
const BRIGHTMANE: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Brightmane"] };
const THRUK_STAGED: PickSpec = { type: "enemy", control: "any", stagingOnly: true, names: ["Thruk"] };
const FELAROF_STAGED: PickSpec = { type: "objective", control: "any", stagingOnly: true, names: ["Felaróf"] };

// The Orc-host enemies the players take at stage 3A: a code, available while a copy is set aside.
const ORC_HOST = ["300042", "300043", "300044"] as const;
// The first player's second pick is left out (his Orc Battalion is one of his two): the options of the second Choose are offered to the other players only.
const takeEnemy = (code: string, second: boolean): { id: string; requires: Condition; instructions: Instruction[] } => ({
  id: code,
  requires: second ? NOT_FIRST : { kind: "setAsideHas", code },
  instructions: [{ verb: "EngageSetAside", code, ...(second ? { when: { kind: "setAsideHas" as const, code } } : {}) }],
});

const REGULAR: readonly (Effect | ReturnType<typeof copyLine>)[] = [
  // 300021 Wild Country, 300022 Endless Grasslands, 300023 Windworn Villages, 300024 Humpbacked Downs. Forced (alep.errata.300021 to .300024): at the end of the travel phase, if there is no vast active location (a game with no active location
  // included), each player deals 1 damage to a character he controls, exhausts an ally he controls, chooses and discards 1 card, raises his threat by 1. Shadow: with a vast active location, 1 damage to the defender; an additional attack
  // (faq.additional-attacks); 1 attachment of the defender discarded; the defender raises his threat by 2.
  ...rohan(
    "300021",
    [EACH_PLAYER([{ verb: "Pick", pick: CHARACTER_YOU }, { verb: "DamageCard", amount: 1, target: "picked" }])],
    [{ verb: "DamageCard", amount: 1, target: "defender", when: CAN_PICK(VAST_ACTIVE) }],
  ),
  ...rohan(
    "300022",
    [EACH_PLAYER([{ verb: "Pick", pick: ALLY_YOU }, { verb: "Exhaust", target: { kind: "picked" } }])],
    [{ verb: "AfterAttack", when: CAN_PICK(VAST_ACTIVE), instructions: [{ verb: "ImmediateAttack" }] }],
  ),
  ...rohan(
    "300023",
    [EACH_PLAYER([{ verb: "DiscardFromHand", amount: 1 }])],
    [
      { verb: "Pick", pick: { type: "attachment", control: "any", attachedTo: "defender", nonObjective: true }, when: CAN_PICK(VAST_ACTIVE) },
      { verb: "Discard", target: { kind: "picked" }, when: CAN_PICK(VAST_ACTIVE) },
    ],
  ),
  ...rohan("300024", [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }], [{ verb: "RaiseThreat", amount: 2, when: CAN_PICK(VAST_ACTIVE) }]),

  // 300025 Ride Through the Night. A:1: each restricted attachment the players control is exhausted (a Mount on a hero included); with none ready to exhaust the card gains surge. Shadow: with a vast active location the defender cannot ready
  // until the end of the round.
  {
    id: "300025:whenRevealed:1",
    cardCode: "300025",
    lines: ["300025:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: { kind: "all", conditions: [NO_PICK({ type: "attachment", control: "any", controlled: true, keyword: "restricted", state: "ready" }), NO_PICK({ type: "objective", control: "any", controlled: true, keyword: "restricted", state: "ready" })] } },
      { verb: "Each", pick: { type: "attachment", control: "any", controlled: true, keyword: "restricted", state: "ready" }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
      { verb: "Each", pick: { type: "objective", control: "any", controlled: true, keyword: "restricted", state: "ready" }, instructions: [{ verb: "Exhaust", target: { kind: "picked" } }] },
    ],
  },
  { id: "300025:shadow:1", cardCode: "300025", lines: ["300025:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "endOfRound", target: "defender", when: CAN_PICK(VAST_ACTIVE) }] },

  // 300026 The Green Sea. A:1: vast locations (staged and active) get +3 quest points and are immune to player card effects. A:2: at the beginning of the travel phase with no vast location in the staging area, cards are discarded until a vast
  // location is discarded, and it is added to the staging area.
  {
    id: "300026:constant:1",
    cardCode: "300026",
    lines: ["300026:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "questPoints", amount: 3, until: "whileSourceInPlay", holders: VAST_LOCATION },
      { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: VAST_LOCATION },
    ],
  },
  {
    id: "300026:forced:1",
    cardCode: "300026",
    lines: ["300026:A:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [PHASE("Travel"), NO_PICK(VAST_STAGED)] },
    instructions: [{ verb: "DiscardUntil", type: "location", vast: true, reshuffle: true }, { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY("location") }],
  },

  // 300041 Orc Battalion. A:1: no combat damage while fewer than 3 characters attack it (needsAttackers, eorl/attackers.ts). A:2: each character declared as an attacker against it takes 1 damage.
  { id: "300041:constant:1", cardCode: "300041", lines: ["300041:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "needsAttackers", amount: 3, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300041:forced:1",
    cardCode: "300041",
    lines: ["300041:A:2"],
    timing: "forced",
    trigger: "declaredAttacker",
    subject: { type: "character", control: "any" },
    condition: { kind: "matches", card: "other", pick: THIS_ENEMY },
    instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }],
  },

  // 300042 Servant of the Eye. A:2: when it attacks, the defending player raises his threat by 1. Shadow: the defender raises his threat by 2.
  { id: "300042:forced:1", cardCode: "300042", lines: ["300042:A:2"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "RaiseThreat", amount: 1, who: "defendingPlayer" }] },
  { id: "300042:shadow:1", cardCode: "300042", lines: ["300042:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: 2 }] },

  // 300043 Black Land Scouts. A:1: at the beginning of the combat phase the first player chooses: each player raises his threat by 1, or 4 damage is dealt among characters in play. Shadow: 2 damage among characters the defender controls.
  {
    id: "300043:forced:1",
    cardCode: "300043",
    lines: ["300043:A:1"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: PHASE("Combat"),
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 1, who: "eachSeat" }] },
          { id: "dealDamage", instructions: [{ verb: "AssignDamage", amount: 4, pick: { type: "character", control: "any" } }] },
        ],
      },
    ],
  },
  { id: "300043:shadow:1", cardCode: "300043", lines: ["300043:A:2"], timing: "shadow", instructions: [{ verb: "AssignDamage", amount: 2, pick: CHARACTER_YOU }] },

  // 300044 Orcish Horse-butcher. A:1: when it deals damage to a character, the engaged player discards an attachment of that character (not a Mount) or raises his threat by 1. Shadow: the defender discards an attachment he controls (not a Mount) or raises his threat by 3.
  {
    id: "300044:forced:1",
    cardCode: "300044",
    lines: ["300044:A:1"],
    timing: "forced",
    trigger: "damagedByAttack",
    subject: { type: "character", control: "any" },
    condition: ATTACKS_ME,
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "discard",
            requires: CAN_PICK({ type: "attachment", control: "any", onSubject: true, nonObjective: true }),
            instructions: [{ verb: "Pick", pick: { type: "attachment", control: "any", onSubject: true, nonObjective: true } }, { verb: "Discard", target: { kind: "picked" } }],
          },
          { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 1 }] },
        ],
      },
    ],
  },
  {
    id: "300044:shadow:1",
    cardCode: "300044",
    lines: ["300044:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          {
            id: "discard",
            requires: CAN_PICK({ type: "attachment", control: "you", nonObjective: true }),
            instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true } }, { verb: "Discard", target: { kind: "picked" } }],
          },
          { id: "raiseThreat", instructions: [{ verb: "RaiseThreat", amount: 3 }] },
        ],
      },
    ],
  },

  // 300045 Crimson Banner. A:3: attached to the non-unique Orc enemy in play with the highest engagement cost. A:2: attached to an enemy it counts as a Condition attachment whose Forced effect raises each player's threat at the end of the round by
  // the number of Orc enemies in play.
  { id: "300045:constant:1", cardCode: "300045", lines: ["300045:A:2"], timing: "constant", condition: HOST_IS_ENEMY, instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  {
    id: "300045:forced:1",
    cardCode: "300045",
    lines: ["300045:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    condition: HOST_IS_ENEMY,
    instructions: [{ verb: "RaiseThreat", amount: { count: { type: "enemy", control: "any", staging: true, trait: "Orc" } }, who: "eachSeat" }],
  },
  {
    id: "300045:whenRevealed:1",
    cardCode: "300045",
    lines: ["300045:A:3"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, trait: "Orc", nonUnique: true, highestEngagementCost: true, who: "firstPlayer" } },
      { verb: "AttachSelfToPicked", when: CAN_PICK({ type: "enemy", control: "any", staging: true, trait: "Orc", nonUnique: true }) },
    ],
  },

  // 300046 White Mountain Reinforcements. A:1: each player not engaged with an enemy searches the encounter deck and discard pile for an enemy and puts it into play engaged with him; then the deck is shuffled. A:2: each shadow card with no
  // shadow effect gains "Shadow: Raise your threat by 1" (the table flag blankShadowGains, rules/combat/shadow.ts).
  {
    id: "300046:whenRevealed:1",
    cardCode: "300046",
    lines: ["300046:A:1"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "engaged", when: NO_PICK({ type: "enemy", control: "you" }) }]), { verb: "ShuffleEncounterDeck" }],
  },
  { id: "300046:constant:1", cardCode: "300046", lines: ["300046:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "blankShadowGains", amount: 1, until: "whileSourceInPlay", target: "table" }] },

  // 300071 Stolen Steeds. A:1: a Mount objective is never discarded and never leaves play (returnsToStagingArea), is announced when claimed, and the settle sweep claims each Mount that lies loose in the staging area (claimsMounts,
  // eorl/mount-claim.ts; alep.faq-300071). A:2: at the end of the round 1 progress goes to the quest for each Mount the players control (the active location first), then each player raises his threat by 1 for each Mount in play that the players do not control.
  {
    id: "300071:constant:1",
    cardCode: "300071",
    lines: ["300071:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "claimsMounts", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "returnsToStagingArea", amount: 1, until: "whileSourceInPlay", holders: MOUNT_OBJECTIVE },
      { verb: "ModifyStat", stat: "announcesClaim", amount: 1, until: "whileSourceInPlay", holders: MOUNT_OBJECTIVE },
    ],
  },
  {
    id: "300071:forced:1",
    cardCode: "300071",
    lines: ["300071:A:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "QuestProgress", amount: HELD_COUNT, when: { kind: "count", pick: MOUNTS_HELD, min: 1 } },
      { verb: "RaiseThreat", amount: { count: MOUNTS_LOOSE }, who: "eachSeat", when: { kind: "count", pick: MOUNTS_LOOSE, min: 1 } },
    ],
  },

  // 300072 Flinthoof (Guarded (enemy), Restricted). A:2: the enemy guarding it gets +1 Attack. A:4: Combat Action, exhaust it to deal 1 damage to an enemy in play.
  { id: "300072:whenRevealed:1", cardCode: "300072", lines: ["300072:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["enemy"] }] },
  { id: "300072:constant:2", cardCode: "300072", lines: ["300072:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("enemy") }] },
  {
    id: "300072:action:1",
    cardCode: "300072",
    lines: ["300072:A:4"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: MOUNT_ACTION("Combat"),
    instructions: [{ verb: "Pick", pick: ENEMY_IN_PLAY }, { verb: "DamageCard", amount: 1, target: "picked" }],
  },

  // 300073 Brightmane (Guarded (location), Restricted). A:2: the location or enemy guarding it gets +1 Threat. A:4: Quest Action, exhaust it to look at the top card of the encounter deck; a location may be discarded.
  { id: "300073:whenRevealed:1", cardCode: "300073", lines: ["300073:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["location"] }] },
  {
    id: "300073:constant:2",
    cardCode: "300073",
    lines: ["300073:A:2"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("location") },
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: GUARD_OF_SOURCE("enemy") },
    ],
  },
  {
    id: "300073:action:1",
    cardCode: "300073",
    lines: ["300073:A:4"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: MOUNT_ACTION("Quest"),
    instructions: [
      { verb: "LookAtTop" },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "discard", requires: { kind: "encounterTop", cardType: "location" }, instructions: [{ verb: "MoveEncounterCard", card: "deckTop", to: "discard" }] },
          { id: "keep", instructions: [] },
        ],
      },
    ],
  },

  // 300074 Felaróf (Guarded (enemy), Restricted). A:2: when the enemy guarding it attacks it is dealt 2 additional shadow cards. A:3: Combat Action, exhaust it to discard a facedown shadow card from play.
  { id: "300074:whenRevealed:1", cardCode: "300074", lines: ["300074:A:1"], timing: "whenRevealed", instructions: [{ verb: "GuardObjective", types: ["enemy"] }] },
  {
    id: "300074:forced:1",
    cardCode: "300074",
    lines: ["300074:A:2"],
    timing: "forced",
    trigger: "attacks",
    subject: { type: "enemy", control: "any", staging: true, guardsNamed: "Felaróf" },
    instructions: [{ verb: "DealShadowTo", target: "subject", times: 2 }],
  },
  {
    id: "300074:action:1",
    cardCode: "300074",
    lines: ["300074:A:3"],
    timing: "action",
    cost: { kind: "exhaustSelf" },
    condition: MOUNT_ACTION("Combat"),
    instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, facedownShadow: true } }, { verb: "DiscardShadow" }],
  },

  // 300075 Thruk. A:1: Thruk engages the first player while he is in the staging area and guards no objective (immune to player card effects is printed). A:2: at the beginning of the combat phase, if he guards no objective, he makes an immediate
  // attack against the engaged player.
  {
    id: "300075:constant:1",
    cardCode: THRUK,
    lines: ["300075:A:1"],
    timing: "constant",
    condition: NO_PICK(IS_GUARD_SELF),
    instructions: [{ verb: "ModifyStat", stat: "engagesFirstPlayer", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "300075:forced:1",
    cardCode: THRUK,
    lines: ["300075:A:2"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "all", conditions: [PHASE("Combat"), { kind: "sourceIn", zone: "engaged" }, NO_PICK(IS_GUARD_SELF)] },
    instructions: [{ verb: "ImmediateAttack" }],
  },

  // 300076 Saddle-slasher. A:1: Archery X, X is 2 plus 1 for each Mount the players control. Shadow: with a Mount, the defender attaches it to the attacking enemy as a guarded objective, or the defending character is discarded after the attack resolves.
  { id: "300076:constant:1", cardCode: "300076", lines: ["300076:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archery", amount: { ...HELD_COUNT, plus: 2 }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "300076:shadow:1",
    cardCode: "300076",
    lines: ["300076:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "attach", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "Pick", pick: MOUNTS_YOU }, { verb: "AttachGuard", guard: "attacker", to: "picked", detach: true, stayEngaged: true }] },
          { id: "discard", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "AfterAttack", instructions: [{ verb: "Discard", target: { kind: "other" } }] }] },
        ],
      },
    ],
  },

  // 300077 Rein-ripper. A:1: when it attacks it is dealt 2 additional shadow cards; the engaged player may attach a Mount he controls to it as a guarded objective to cancel that. Shadow: the attacker gets +1 Attack for each Mount the players control.
  {
    id: "300077:forced:1",
    cardCode: "300077",
    lines: ["300077:A:1"],
    timing: "forced",
    trigger: "attacks",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "attach", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "Pick", pick: MOUNTS_YOU }, { verb: "AttachGuard", guard: "self", to: "picked", detach: true, stayEngaged: true }] },
          { id: "deal", instructions: [{ verb: "DealShadowTo", target: "self", times: 2 }] },
        ],
      },
    ],
  },
  { id: "300077:shadow:1", cardCode: "300077", lines: ["300077:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: HELD_COUNT, until: "endOfAttack", target: "attacker" }] },

  // 300078 Bridle-biter. A:2: it engages the player who controls the most Mount objectives (a tie: the first player chooses among them). Shadow: it is put into play engaged with the defender and dealt a shadow card.
  { id: "300078:whenRevealed:1", cardCode: "300078", lines: ["300078:A:2"], timing: "whenRevealed", instructions: [{ verb: "EngageSeatWithMost", pick: MOUNTS_YOU, controlled: true }] },
  { id: "300078:shadow:1", cardCode: "300078", lines: ["300078:A:3"], timing: "shadow", instructions: [{ verb: "EngageShadowCard" }, { verb: "DealShadowTo", target: "self", when: { kind: "sourceIn", zone: "engaged" } }] },

  // 300079 Pommel-pouncer. A:1: in the staging area with no Mount attached it takes the next Mount a player would claim, as its guarded objective (takesUnclaimedMount, eorl/mount-claim.ts; alep.faq-300071): one Mount only.
  {
    id: "300079:constant:1",
    cardCode: "300079",
    lines: ["300079:A:1"],
    timing: "constant",
    condition: { kind: "all", conditions: [{ kind: "sourceIn", zone: "staging" }, NO_PICK({ type: "enemy", control: "any", staging: true, isSource: true, guardsTrait: "Mount" })] },
    instructions: [{ verb: "ModifyStat", stat: "takesUnclaimedMount", amount: 1, until: "whileSourceInPlay", target: "self" }],
  },

  // 300080 Spoiled Pasture. A:1: its threat X is 2 plus 2 for each Mount the players control. A:2: after a player loses control of a Mount (mountLost, eorl/mount-held.ts), his threat rises by 1. Shadow: the defender raises his threat by 1 for each Mount he controls.
  { id: "300080:constant:1", cardCode: "300080", lines: ["300080:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { ...HELD_COUNT, times: 2, plus: 2 }, until: "whileSourceInPlay", target: "self" }] },
  { id: "300080:forced:1", cardCode: "300080", lines: ["300080:A:2"], timing: "forced", trigger: "mountLost", subject: MOUNT_OBJECTIVE, instructions: [{ verb: "RaiseThreat", amount: 1, who: "eventSeat" }] },
  { id: "300080:shadow:1", cardCode: "300080", lines: ["300080:A:3"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: { count: MOUNTS_YOU }, when: CAN_PICK(MOUNTS_YOU) }] },

  // 300081 Horse Thieves' Hovel, 300082 Horse Lord's Lodge. A:1: when the players may travel they must travel to a non-vast location (mustTravelNonVast, eorl/vast-reads.ts; vast locations stay in the staging area). A:2: after the location leaves play explored, with fewer
  // than 1 Per Player enemies (locations) in play, cards are discarded until one is discarded, and it is added to the staging area.
  {
    id: "300081:constant:1",
    cardCode: "300081",
    lines: ["300081:A:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "mustTravelNonVast", amount: 1, until: "whileSourceInPlay", target: "table" }],
  },
  {
    id: "300081:forced:1",
    cardCode: "300081",
    lines: ["300081:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "subjectExplored" },
    instructions: [
      { verb: "DiscardUntil", type: "enemy", reshuffle: true, when: { kind: "not", condition: { kind: "count", pick: ENEMY_IN_PLAY, min: 1 } } },
      { verb: "MoveEncounterCard", card: "picked", to: "staging", when: PICKED_OUT_OF_PLAY("enemy") },
    ],
  },
  copyLine("300081:A:1", "300082:A:1"),
  {
    id: "300082:forced:1",
    cardCode: "300082",
    lines: ["300082:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "subjectExplored" },
    instructions: [
      { verb: "DiscardUntil", type: "location", reshuffle: true, when: { kind: "not", condition: { kind: "count", pick: { type: "location", control: "any", staging: true }, min: 1 } } },
      ...FROM_DISCARD_TO_STAGING("location").slice(1),
    ],
  },

  // 300083 Thirst for Horse Blood. Each player who controls a Mount chooses, first player first: reveal an encounter card, or attach a Mount he controls to the enemy with the highest engagement cost that has no attachment, as a guarded objective.
  // With no Mount controlled by any player it gains surge.
  {
    id: "300083:whenRevealed:1",
    cardCode: "300083",
    lines: ["300083:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "GainSurge", when: NO_PICK(MOUNTS_HELD) },
      EACH_PLAYER([
        {
          verb: "Choose",
          who: "actor",
          options: [
            { id: "reveal", requires: CAN_PICK(MOUNTS_YOU), instructions: [{ verb: "RevealEncounter" }] },
            {
              id: "attach",
              requires: { kind: "all", conditions: [CAN_PICK(MOUNTS_YOU), CAN_PICK({ type: "enemy", control: "any", staging: true, highestEngagementCost: true, hasAttachment: { none: true } })] },
              instructions: [
                { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, highestEngagementCost: true, hasAttachment: { none: true } } },
                { verb: "Pick", pick: MOUNTS_YOU },
                { verb: "AttachGuard", guard: "previous", to: "picked", detach: true, stayEngaged: true },
              ],
            },
          ],
        },
      ]),
    ],
  },

  // 300084 Overburdened. A:1: each player who controls more than 2 attachments discards 1 (2 with more than 5), a Mount excepted (the second check reads 5 or more because the first discard already took one); with none discarded it gains surge. Shadow: the defender discards 1 random card from his hand.
  {
    id: "300084:whenRevealed:1",
    cardCode: "300084",
    lines: ["300084:A:1"],
    timing: "whenRevealed",
    instructions: [
      EACH_PLAYER([
        { verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true }, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 3 } },
        { verb: "Discard", target: { kind: "picked" }, counted: true, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 3 } },
        { verb: "Pick", pick: { type: "attachment", control: "you", nonObjective: true }, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 5 } },
        { verb: "Discard", target: { kind: "picked" }, counted: true, when: { kind: "count", pick: { type: "attachment", control: "you" }, min: 5 } },
      ]),
      { verb: "GainSurge", when: { kind: "noneDiscarded" } },
    ],
  },
  { id: "300084:shadow:1", cardCode: "300084", lines: ["300084:A:2"], timing: "shadow", instructions: [{ verb: "DiscardRandomFromHand" }] },
];

// The quest cards. Stage 1 (300091): Setup: Stolen Steeds, Flinthoof and Brightmane lie in the staging area and Thruk, Felaróf and the 8 Orc-host enemies are set aside (the scenario's piles); the deck is shuffled, Flinthoof and Brightmane
// are guarded (an enemy and a location are discarded until found, and added to the staging area), then each other player discards until a location or enemy is discarded and adds it to the staging area.
// B:1 (stages 1 and 2): the stage cannot be defeated unless the players control 2 (3) Mounts (rr.quest-advancement: the progress stays on the stage).
const STAGES: readonly Effect[] = [
  {
    id: "300091:setup:1",
    cardCode: STAGE_1,
    lines: ["300091:A:1"],
    timing: "setup",
    instructions: [
      { verb: "ShuffleEncounterDeck" },
      { verb: "Each", pick: FLINTHOOF, instructions: [{ verb: "GuardObjective", target: "picked", types: ["enemy"] }] },
      { verb: "Each", pick: BRIGHTMANE, instructions: [{ verb: "GuardObjective", target: "picked", types: ["location"] }] },
      EACH_PLAYER([
        { verb: "DiscardUntil", types: ["enemy", "location"], reshuffle: true, when: NOT_FIRST },
        { verb: "MoveEncounterCard", card: "picked", to: "staging", when: { kind: "matches", card: "picked", pick: { type: "card", control: "any" }, inPlay: false } },
      ]),
    ],
  },
  { id: "300091:constant:1", cardCode: STAGE_1, lines: ["300091:B:1"], timing: "constant", condition: { kind: "not", condition: { kind: "count", pick: MOUNTS_HELD, min: 2 } }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 300092 Stage 2. A:1: end the combat phase; shuffle the discard pile into the deck; the first player adds Thruk to the staging area guarding Felaróf; each other player discards until an enemy is discarded and puts it into play engaged with him.
  // B:1: Thruk cannot take damage unless this stage holds at least 4 progress. B:2: cannot be defeated unless the players control 3 Mounts.
  {
    id: "300092:whenRevealed:1",
    cardCode: STAGE_2,
    lines: ["300092:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "EndPhase", when: PHASE("Combat") },
      { verb: "ShuffleEncounterDiscard" },
      { verb: "AddSetAsideToStaging", code: THRUK },
      { verb: "AddSetAsideToStaging", code: "300074" },
      { verb: "Pick", pick: THRUK_STAGED },
      { verb: "Pick", pick: FELAROF_STAGED },
      { verb: "AttachGuard", guard: "previous", to: "picked" },
      EACH_PLAYER([
        { verb: "DiscardUntil", type: "enemy", reshuffle: true, when: NOT_FIRST },
        { verb: "MoveEncounterCard", card: "picked", to: "engaged", when: PICKED_OUT_OF_PLAY("enemy") },
      ]),
    ],
  },
  {
    id: "300092:constant:1",
    cardCode: STAGE_2,
    lines: ["300092:B:1"],
    timing: "constant",
    condition: { kind: "not", condition: { kind: "stageProgress", min: 4 } },
    instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: ["Thruk"] } }],
  },
  { id: "300092:constant:2", cardCode: STAGE_2, lines: ["300092:B:2"], timing: "constant", condition: { kind: "not", condition: { kind: "count", pick: MOUNTS_HELD, min: 3 } }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 300093 Stage 3. A:1: end the combat phase; shuffle the discard pile into the deck; Thruk is added from the victory display; each player chooses 2 enemies of the set-aside Orc-host cards and puts them into play engaged with him, one of them Orc Battalion
  // (the first player takes it, for it is one card). B:1: no staging step, and an empty encounter deck is refilled from the discard pile. B:2: every attack is dealt an additional shadow card. B:3: a Mount attached to an enemy loses the game; no enemy in play wins it.
  {
    id: "300093:whenRevealed:1",
    cardCode: STAGE_3,
    lines: ["300093:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "EndPhase", when: PHASE("Combat") },
      { verb: "ShuffleEncounterDiscard" },
      { verb: "AddSetAsideToStaging", code: THRUK, outOfPlay: true, when: { kind: "inVictory", code: THRUK, is: true } },
      EACH_PLAYER([
        { verb: "EngageSetAside", code: "300041", when: { kind: "all", conditions: [{ kind: "firstPlayer" }, { kind: "setAsideHas", code: "300041" }] } },
        { verb: "Choose", who: "actor", options: ORC_HOST.map((code) => takeEnemy(code, false)) as never },
        { verb: "Choose", who: "actor", options: ORC_HOST.map((code) => takeEnemy(code, true)) as never },
      ]),
    ],
  },
  {
    id: "300093:constant:1",
    cardCode: STAGE_3,
    lines: ["300093:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "skipStaging", amount: 1, until: "whileSourceInPlay", target: "table" },
      { verb: "ModifyStat", stat: "encounterRefill", amount: 1, until: "whileSourceInPlay", target: "table" },
    ],
  },
  { id: "300093:forced:1", cardCode: STAGE_3, lines: ["300093:B:2"], timing: "forced", trigger: "attacks", subject: ANY_ENEMY, instructions: [{ verb: "DealShadowTo", target: "subject" }] },
  {
    id: "300093:constant:2",
    cardCode: STAGE_3,
    lines: ["300093:B:3"],
    timing: "constant",
    condition: CAN_PICK({ type: "enemy", control: "any", staging: true, guardsTrait: "Mount" }),
    instructions: [{ verb: "LoseGame" }],
  },
  { id: "300093:constant:3", cardCode: STAGE_3, lines: ["300093:B:3"], timing: "constant", condition: { kind: "enemyInPlay", is: false }, instructions: [{ verb: "WinGame" }] },
];

export const AUTHORED_EFFECTS: readonly Effect[] = withCopies([...REGULAR, ...STAGES]);
export const AUTHORED_REPLACES: readonly string[] = [];
