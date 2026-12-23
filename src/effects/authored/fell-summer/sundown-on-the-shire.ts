import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { MANY_PLAYERS } from "../conditions.ts";

// Records for Sundown on the Shire (fell-summer cycle part 2, no campaign card). Every line is read from the scan ledger (data/printed/fell-summer.json); the shared sets (Wolves, Shire's Edge, Distractions) have their own records.
// Rules: alep.wolf-deck, alep.errata.307101, alep.setup-sundown-on-the-shire, rr.forced, rr.restricted, rr.defending-player (data/rules/entries.json). Readings: docs/scenarios/fell-summer/sundown-on-the-shire.md.

const PACKLEADER = "307063";
const WOODY_END = "307064";
const MORNING = "307065";
const SUNSET = "307066";

const fell = (is: Extract<Condition, { kind: "fell" }>["is"], min?: number): Extract<Condition, { kind: "fell" }> => ({ kind: "fell", is, ...(min != null ? { min } : {}) });
const LATE = fell("sundownLate");
const NIGHT = fell("sundownNight");
const NOT_LATE: Condition = { kind: "not", condition: LATE };
const NOT_NIGHT: Condition = { kind: "not", condition: NIGHT };
const UNDEFENDED: Condition = { kind: "undefended" };

const eachPlayer = (...instructions: Extract<Instruction, { verb: "ForEachPlayer" }>["instructions"]): Instruction => ({ verb: "ForEachPlayer", order: "firstFirst", instructions });

const CHICKEN: PickSpec = { type: "objective", control: "any", trait: "Chicken" };
const OWN_CHICKEN: PickSpec = { type: "objective", control: "you", trait: "Chicken" };
const OWN_CHARACTER: PickSpec = { type: "character", control: "you" };
const OWN_READY: PickSpec = { type: "character", control: "you", state: "ready" };
const ENGAGED_WOLF: PickSpec = { type: "enemy", control: "any", engaged: "you", trait: "Wolf" };
const ANY_ENGAGED_WOLF: PickSpec = { type: "enemy", control: "any", trait: "Wolf" };
const OWN_ATTACHMENT: PickSpec = { type: "attachment", control: "you" };
const COSTLIEST_ATTACHMENT: PickSpec = { type: "attachment", control: "you", highestCost: true };

const damageOwn = (amount: number, when?: Condition) => [
  { verb: "Pick" as const, pick: OWN_CHARACTER, ...(when ? { when } : {}) },
  { verb: "DamageCard" as const, amount, target: "picked" as const, ...(when ? { when } : {}) },
];

// "Forced: At the end of the round, trigger all Fowl effects." begins every side of the Time cards.
const FOWL = { verb: "SundownTriggerFowl" } as const;
const revealWolfEngaged = { verb: "SundownRevealWolf", engage: true } as const;

// A Fowl effect: the Chicken's own, resolved by SundownTriggerFowl.
const fowl = (code: string, instructions: Effect["instructions"], condition?: Condition): Effect => ({
  id: `${code}:triggered:1`,
  cardCode: code,
  lines: [`${code}:A:2`],
  timing: "triggered",
  trigger: "fowl",
  subject: "self",
  ...(condition ? { condition } : {}),
  instructions,
});

// "If a Chicken objective leaves play, the players lose the game" (stages 1B and 2B); a Chicken enemy (Bloodfeather) is no objective.
const chickenLoss = (id: string, cardCode: string, line: string): Effect => ({ id, cardCode, lines: [line], timing: "forced", trigger: "leftPlay", subject: CHICKEN, instructions: [{ verb: "LoseGame", reason: "A Chicken left play" }] });

const ableBeforeSunset = (pick: PickSpec): Condition => ({ kind: "all", conditions: [fell("sundownEarly"), { kind: "canPick", pick }] });

const attackBonus = (amount: number, when: Condition): Instruction => ({ verb: "ModifyStat", stat: "attack", amount, until: "endOfAttack", target: "attacker", when });

const OR_UNDEFENDED: Condition = { kind: "any", conditions: [NIGHT, UNDEFENDED] };
const BREAKFAST: Condition = { kind: "optionTaken", id: "breakfast" };
const SECOND_BREAKFAST: Condition = { kind: "optionTaken", id: "secondBreakfast" };
const LUNCHEON: Condition = { kind: "optionTaken", id: "luncheon" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 307099 Journey to Woodhall. A:1 Setup: the Wolf deck is built, each player takes a random Chicken, and the first player chooses when to leave (Morning is already in staging, the other Chickens, Packleader, Woody End and Sunset set aside: the piles).
  {
    id: "307099:setup:1",
    cardCode: "307099",
    lines: ["307099:A:1"],
    timing: "setup",
    instructions: [
      { verb: "SundownBuildWolfDeck", seatedRows: true },
      eachPlayer({ verb: "SundownTakeChicken" }),
      {
        verb: "Choose",
        who: "firstPlayer",
        different: true,
        options: [
          { id: "breakfast", instructions: [] },
          { id: "secondBreakfast", instructions: [] },
          { id: "luncheon", instructions: [] },
        ],
      },
      { verb: "Each", pick: { type: "hero", control: "any" }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }], when: BREAKFAST },
      eachPlayer({ verb: "Pick", pick: { type: "hero", control: "you", state: "ready" }, when: BREAKFAST }, { verb: "Exhaust", target: { kind: "picked" }, when: BREAKFAST }),
      { verb: "SundownFlipTime", when: SECOND_BREAKFAST },
      eachPlayer({ verb: "SundownTradeChicken", when: LUNCHEON }, { verb: "SundownPutFromHand", when: LUNCHEON }),
      { verb: "SundownFlipTime", tokens: 1, when: LUNCHEON },
    ],
  },
  // B:1 each player adds a location. B:2 Night in play, or a Chicken leaving play, loses.
  { id: "307099:whenRevealed:1", cardCode: "307099", lines: ["307099:B:1"], timing: "whenRevealed", instructions: [eachPlayer({ verb: "DiscardUntil", type: "location" }, { verb: "MoveEncounterCard", card: "picked", to: "staging" })] },
  { id: "307099:constant:1", cardCode: "307099", lines: ["307099:B:2"], timing: "constant", condition: NIGHT, instructions: [{ verb: "LoseGame", reason: "Night is in play" }] },
  chickenLoss("307099:forced:1", "307099", "307099:B:2"),

  // 307100 Searching Woody End. A:1: Woody End comes into staging; with 3 or more players a Watchful Wood is revealed; in Sunset 1 card per player is revealed from the Wolf deck. B:2 is generated.
  {
    id: "307100:whenRevealed:1",
    cardCode: "307100",
    lines: ["307100:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "AddSetAsideToStaging", code: WOODY_END },
      { verb: "SearchReveal", code: "307034", who: "firstPlayer", when: MANY_PLAYERS },
      { verb: "ShuffleEncounterDeck", when: MANY_PLAYERS },
      eachPlayer({ verb: "SundownRevealWolf", when: fell("sundownSunset") }),
    ],
  },
  chickenLoss("307100:forced:1", "307100", "307100:B:1"),

  // 307101 Ambushed at the Campsite (the erratum's text). A:1: the quest phase ends, each player engages a Wolf, Packleader arrives. EndPhase takes effect once this effect is done, so Packleader is marked for the end-of-phase attack he does not make (alep.errata.307101).
  {
    id: "307101:whenRevealed:1",
    cardCode: "307101",
    lines: ["307101:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "EndPhase", when: { kind: "phase", is: "Quest" } },
      eachPlayer(revealWolfEngaged),
      { verb: "AddSetAsideToStaging", code: PACKLEADER },
      { verb: "Each", pick: { type: "enemy", control: "any", names: ["Packleader"], staging: true }, instructions: [{ verb: "ModifyStat", stat: "sundownPackArrived", amount: 1, until: "endOfRound", target: "picked" }], when: { kind: "phase", is: "Quest" } },
    ],
  },
  // B:1 Packleader is engaged with the first player. B:2 a Chicken that leaves is removed and its controller raises threat by 3. B:3 the end of the round wins with Packleader in the victory display, else stage 4A.
  { id: "307101:constant:1", cardCode: "307101", lines: ["307101:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagedWithFirst", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", names: ["Packleader"], staging: true } }, { verb: "ModifyStat", stat: "showsConsidered", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", names: ["Packleader"], staging: true } }] },
  { id: "307101:forced:1", cardCode: "307101", lines: ["307101:B:2"], timing: "forced", trigger: "leftPlay", subject: CHICKEN, instructions: [{ verb: "MoveEncounterCard", card: "subject", to: "removed" }, { verb: "RaiseThreat", amount: 3, who: "eventSeat" }] },
  {
    id: "307101:forced:2",
    cardCode: "307101",
    lines: ["307101:B:3"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [
      { verb: "WinGame", when: { kind: "inVictory", code: PACKLEADER, is: true } },
      { verb: "AdvanceStage", when: { kind: "inVictory", code: PACKLEADER, is: false } },
    ],
  },

  // 307102 Flight to Woodhall. A:1: the discard pile is shuffled in and 1 Wolf per player is revealed. B:1: X is 15 per player and every reveal comes from the Wolf deck. B:2 a Chicken that leaves is removed. B:3 defeating it wins.
  { id: "307102:whenRevealed:1", cardCode: "307102", lines: ["307102:A:1"], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard" }, eachPlayer({ verb: "SundownRevealWolf" })] },
  {
    id: "307102:constant:1",
    cardCode: "307102",
    lines: ["307102:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 15 }, until: "whileSourceInPlay", target: "self" },
      { verb: "ModifyStat", stat: "sundownWolfReveals", amount: 1, until: "whileSourceInPlay", target: "table" },
    ],
  },
  { id: "307102:forced:1", cardCode: "307102", lines: ["307102:B:2"], timing: "forced", trigger: "leftPlay", subject: CHICKEN, instructions: [{ verb: "MoveEncounterCard", card: "subject", to: "removed" }] },
  { id: "307102:forced:2", cardCode: "307102", lines: ["307102:B:3"], timing: "forced", trigger: "questCardDefeated", subject: "self", instructions: [{ verb: "WinGame" }] },

  // 307063 Packleader. A:1 stays in the staging area unless destroyed (Immune is the keyword). A:2 other Wolves get +1 each. A:3 the end of a quest phase with less than 5 progress per player: an attack against each player.
  {
    id: "307063:constant:1",
    cardCode: PACKLEADER,
    lines: ["307063:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", target: "self" },
      { verb: "ModifyStat", stat: "leavesStagingWhenDefeated", amount: 1, until: "whileSourceInPlay", target: "self" },
    ],
  },
  {
    id: "307063:constant:2",
    cardCode: PACKLEADER,
    lines: ["307063:A:2"],
    timing: "constant",
    // The table also notes the quest phase's progress, which A:3 counts.
    instructions: [{ verb: "ModifyStat", stat: "noteQuestProgress", amount: 1, until: "whileSourceInPlay", target: "table" }, ...(["threat", "attack", "defense"] as const).map((stat): Instruction => ({ verb: "ModifyStat", stat, amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", trait: "Wolf", other: true, staging: true } }))],
  },
  {
    id: "307063:forced:1",
    cardCode: PACKLEADER,
    lines: ["307063:A:3"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Quest" }, fell("sundownPackHunts", 5)] },
    instructions: [eachPlayer({ verb: "AttackFromStaging", target: "self" })],
  },

  // 307064 Woody End: traveling makes each player not engaged with a Wolf reveal one and engage it.
  { id: "307064:travel:1", cardCode: WOODY_END, lines: ["307064:A:1"], timing: "travel", instructions: [eachPlayer({ verb: "SundownRevealWolf", engage: true, when: { kind: "not", condition: { kind: "canPick", pick: ENGAGED_WOLF } } })] },

  // 307065 Morning (side A) and Midday (side B).
  { id: "307065:constant:1", cardCode: MORNING, lines: ["307065:A:1"], timing: "constant", condition: { kind: "faceUp", side: "A" }, instructions: [{ verb: "ModifyStat", stat: "threat", amount: -1, until: "whileSourceInPlay", holders: { type: "location", control: "any", stagingOnly: true } }] },
  { id: "307065:forced:1", cardCode: MORNING, lines: ["307065:A:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "faceUp", side: "A" }, instructions: [FOWL, { verb: "FlipCard" }] },
  {
    id: "307065:forced:2",
    cardCode: MORNING,
    lines: ["307065:B:1"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "faceUp", side: "B" },
    instructions: [
      FOWL,
      { verb: "PlaceResourceTokens", amount: 1, on: "self" },
      { verb: "AddSetAsideToStaging", code: SUNSET, when: { kind: "tokens", code: MORNING, min: 3 } },
      { verb: "RemoveFromGame", self: true, when: { kind: "tokens", code: MORNING, min: 3 } },
    ],
  },
  // 307066 Sunset (side A) and Night (side B).
  {
    id: "307066:forced:1",
    cardCode: SUNSET,
    lines: ["307066:A:1"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "faceUp", side: "A" },
    instructions: [
      FOWL,
      eachPlayer({ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 3, who: "actor" }] }, { id: "wolf", instructions: [revealWolfEngaged] }] }),
      { verb: "PlaceResourceTokens", amount: 1, on: "self" },
      { verb: "FlipCard", when: { kind: "tokens", code: SUNSET, min: 3 } },
      { verb: "DiscardResources", target: "self", all: true, when: { kind: "tokens", code: SUNSET, min: 3 } },
    ],
  },
  {
    id: "307066:forced:2",
    cardCode: SUNSET,
    lines: ["307066:B:1"],
    timing: "forced",
    trigger: "endOfRound",
    condition: { kind: "faceUp", side: "B" },
    instructions: [FOWL, eachPlayer({ verb: "RaiseThreat", amount: 2, who: "actor" }, { verb: "Each", pick: ENGAGED_WOLF, instructions: damageOwn(2) }, revealWolfEngaged)],
  },

  // The Chickens: their Fowl effects (their "Cannot have player card attachments" lines are generated).
  fowl("307067", [{ verb: "PlaceResourceTokens", amount: 1, on: "activeLocation" }], { kind: "count", pick: { type: "location", control: "any", active: true, trait: "Distracting" }, min: 1 }),
  fowl("307068", [{ verb: "SundownDiscardWolfTop", engage: "Savage Pup" }]),
  fowl("307069", damageOwn(1)),
  fowl("307070", [
    { verb: "LowerThreat", amount: 1, who: "actor", when: NOT_NIGHT },
    { verb: "Pick", pick: { ...OWN_READY, notSource: true }, when: LATE },
    { verb: "Exhaust", target: { kind: "picked" }, when: LATE },
  ]),
  // 307071 Duchess. A:1: she is attached to a hero as she enters play (SundownTakeChicken and the trade), is Restricted (the keyword), and damage to her is dealt to him. A:2 Fowl: name a card type and discard the top card of your deck; a match gives her hero 1 resource.
  { id: "307071:constant:1", cardCode: "307071", lines: ["307071:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "damageToSourceHost", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "307071:constant:2", cardCode: "307071", lines: ["307071:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment" }] },
  { id: "307071:triggered:1", cardCode: "307071", lines: ["307071:A:2"], timing: "triggered", trigger: "fowl", subject: "self", instructions: [{ verb: "NameCardType" }, { verb: "DiscardTopMatching" }, { verb: "AddResources", amount: 1, to: "host", when: { kind: "hobbit", is: "typeMatched" } }] },

  // 307072 Bloodfeather. In the staging area any character may attack him (rr.engaged; docs/brief.md, Considered to be engaged). No `cannotBeEngaged`: the card bars the optional engagement alone, so an engagement check can still engage him.
  { id: "307072:constant:1", cardCode: "307072", lines: ["307072:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "engagedWithAll", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "attackableByAny", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "showsConsidered", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "307072:constant:2", cardCode: "307072", lines: ["307072:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "307072:constant:3", cardCode: "307072", lines: ["307072:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "sundownChickenDefenders", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 307073 Hungry Wolf: its damage goes to a Chicken of the defending player.
  {
    id: "307073:constant:1",
    cardCode: "307073",
    lines: ["307073:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "sundownDamageToChicken", amount: 1, until: "whileSourceInPlay", target: "self" },
      { verb: "ModifyStat", stat: "sundownChicken", amount: 1, until: "whileSourceInPlay", holders: CHICKEN },
    ],
  },

  // 307074 'Short' Conversation: the Time objective's Forced effect now, or, in Night, surge and the victory display.
  {
    id: "307074:whenRevealed:1",
    cardCode: "307074",
    lines: ["307074:A:1"],
    timing: "whenRevealed",
    instructions: [
      // Both "If" sentences are read once, at the reveal: the Night ones run first, so a Sunset this card flips does not also give surge (docs/scenarios/fell-summer/sundown-on-the-shire.md).
      { verb: "GainSurge", when: NIGHT },
      { verb: "AddSourceToVictory", when: NIGHT },
      { verb: "SundownTriggerTime", when: NOT_NIGHT },
    ],
  },
  // 307075 Sundown on the Shire.
  {
    id: "307075:whenRevealed:1",
    cardCode: "307075",
    lines: ["307075:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "SundownRevealWolf" }, { verb: "ModifyStat", stat: "sundownWolfReveals", amount: 1, until: "endOfPhase", target: "table" }, { verb: "GainSurge", when: LATE }],
  },
  // 307076 It Ate What? Each player discards the costliest attachment or 2 attachments; the shadow takes one from the defender, or in Night or undefended the costliest.
  {
    id: "307076:whenRevealed:1",
    cardCode: "307076",
    lines: ["307076:A:1"],
    timing: "whenRevealed",
    instructions: [
      eachPlayer({
        verb: "Choose",
        who: "actor",
        options: [
          { id: "costliest", requires: { kind: "canPick", pick: OWN_ATTACHMENT }, instructions: [{ verb: "Pick", pick: COSTLIEST_ATTACHMENT }, { verb: "Discard", target: { kind: "picked" } }] },
          { id: "two", requires: { kind: "canPick", pick: OWN_ATTACHMENT }, instructions: [{ verb: "Pick", pick: OWN_ATTACHMENT }, { verb: "Discard", target: { kind: "picked" } }, { verb: "Pick", pick: OWN_ATTACHMENT }, { verb: "Discard", target: { kind: "picked" } }] },
        ],
      }),
    ],
  },
  {
    id: "307076:shadow:1",
    cardCode: "307076",
    lines: ["307076:A:2"],
    timing: "shadow",
    instructions: [
      { verb: "Pick", pick: { type: "attachment", control: "any", attachedTo: "defender" }, when: NOT_NIGHT },
      { verb: "Pick", pick: COSTLIEST_ATTACHMENT, when: OR_UNDEFENDED },
      { verb: "Discard", target: { kind: "picked" } },
    ],
  },
  // 307077 Sly Fox. A:1: the first player exhausts a character or damages a Chicken of his; in Sunset or Night both, and the Fox is discarded. A:2: in Sunset or Night 1 damage to a player's Chicken.
  {
    id: "307077:whenRevealed:1",
    cardCode: "307077",
    lines: ["307077:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          // rr.effects: only an option that can change the game is offered.
          { id: "exhaust", requires: ableBeforeSunset(OWN_READY), instructions: [{ verb: "Pick", pick: OWN_READY }, { verb: "Exhaust", target: { kind: "picked" } }] },
          { id: "damage", requires: ableBeforeSunset(OWN_CHICKEN), instructions: [{ verb: "Pick", pick: OWN_CHICKEN }, { verb: "DamageCard", amount: 1, target: "picked" }] },
          { id: "both", requires: LATE, instructions: [{ verb: "Pick", pick: OWN_READY }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "Pick", pick: OWN_CHICKEN }, { verb: "DamageCard", amount: 1, target: "picked" }, { verb: "Discard", target: { kind: "self" } }] },
        ],
      },
    ],
  },
  { id: "307077:shadow:1", cardCode: "307077", lines: ["307077:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: CHICKEN, when: LATE }, { verb: "DamageCard", amount: 1, target: "picked", when: LATE }] },
  // 307078 Peck and Scratch.
  { id: "307078:whenRevealed:1", cardCode: "307078", lines: ["307078:A:1"], timing: "whenRevealed", instructions: [eachPlayer(...damageOwn(2, NOT_LATE), ...damageOwn(3, LATE))] },
  { id: "307078:shadow:1", cardCode: "307078", lines: ["307078:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: OWN_CHICKEN }, { verb: "DamageCard", amount: { stat: "attack", of: "picked" }, target: "attacker" }] },
  // 307079 Fowl Attention.
  {
    id: "307079:whenRevealed:1",
    cardCode: "307079",
    lines: ["307079:A:1"],
    timing: "whenRevealed",
    instructions: [
      // Packleader is only considered engaged and cannot leave staging, so he is no choice (ANY_ENGAGED_WOLF reads the engaged enemies). The Wolf moves without being counted, so "noneReturned" reads the attacks this effect made alone.
      { verb: "Pick", pick: { ...ANY_ENGAGED_WOLF, who: "firstPlayer" } },
      { verb: "MoveEncounterCard", card: "picked", to: "staging" },
      { verb: "AttackFromStaging", who: "firstPlayer", attackBonus: 2 },
      { verb: "SundownRevealWolf", when: { kind: "noneReturned" } },
    ],
  },
  { id: "307079:shadow:1", cardCode: "307079", lines: ["307079:A:2"], timing: "shadow", instructions: [attackBonus(1, NOT_LATE), attackBonus(2, LATE)] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
