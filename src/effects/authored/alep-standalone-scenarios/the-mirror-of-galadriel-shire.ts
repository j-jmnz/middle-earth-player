import type { Condition, Effect, Instruction } from "../../../catalog/boundary.ts";
import { ALWAYS } from "../conditions.ts";

// Set 2 of The Mirror of Galadriel, the encounter side: Easy Mode, The Ring Stays in the Shire, the Wave 1 and Wave 2 objectives, the Shire locations and treacheries (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-2-set-2, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-active-location (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const retreat = (amount: number) => ({ verb: "Retreat" as const, amount });
const hitPoints = (base: number, each: number) => ({ verb: "ModifyStat" as const, stat: "hitPoints" as const, amount: { players: true as const, times: each, plus: base }, ...WHILE, target: "self" as const });
const HERE = { type: "location" as const, control: "you" as const, active: true as const };
const ACTIVE: Condition = { kind: "canPick", pick: HERE };
const NO_ACTIVE: Condition = { kind: "not", condition: ACTIVE };
const RING_READY = { type: "objective" as const, control: "any" as const, names: ["The One Ring"], state: "ready" as const };
const SHIRE = { type: "objective" as const, control: "any" as const, names: ["The Ring Stays in the Shire"] };
// "You may search ..." (506078 to 506080): the player takes the search or declines it.
type Branch = Extract<Instruction, { verb: "Choose" }>["options"][number]["instructions"];
const MAY_SEARCH = (...search: Branch): Instruction => ({ verb: "Choose", who: "actor", options: [{ id: "search", instructions: search }, { id: "decline", instructions: [] }] });
const READY_ATTACHMENTS = { type: "attachment", control: "you", state: "ready" } as const;
const ITEM_IN_DECK = { type: "card", control: "you", from: "deck", cardType: "attachment", trait: "Item" } as const;
const ITEM_SEARCH: Branch = [
  { verb: "Pick", pick: ITEM_IN_DECK },
  { verb: "MovePicked", to: "hand", when: { kind: "not", condition: { kind: "matches", card: "picked", pick: { type: "card", control: "you", trait: "Pipe" } } } },
  { verb: "PutIntoPlay", card: "picked", who: "actor", when: { kind: "matches", card: "picked", pick: { type: "card", control: "you", trait: "Pipe" } } },
  { verb: "ShuffleDeck" },
];
const MINE = { type: "character", control: "you" } as const;
// "An enemy with no shadow cards": any enemy in play, the staging area's too.
const NO_SHADOW_ENEMY = { type: "enemy" as const, control: "any" as const, staging: true as const, hasShadow: false as const };
// The direction traits of the Shire locations: an active location with one of them sends the treachery to its player.
const directions = (...traits: string[]): Extract<Condition, { kind: "canPick" }> => ({ kind: "canPick", pick: { ...HERE, traits: traits as [string, string, ...string[]] } });

// "Either deal 1 damage to the defending character or retreat 2 (if you do not have an active location, do both instead)" (506077 to 506080, A:2).
// The condition is read once, as the choice opens, before a retreat can explore the active location: with one it is a choice of the two, without one the only option does both.
const FARTHING_SHADOW: Effect["instructions"] = [
  {
    verb: "Choose",
    who: "actor",
    options: [
      { id: "damage", requires: ACTIVE, instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },
      { id: "retreat", requires: ACTIVE, instructions: [retreat(2)] },
      { id: "both", requires: NO_ACTIVE, instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }, retreat(2)] },
    ],
  },
];

export const SHIRE_RECORDS: readonly Effect[] = [
  // 506068 Easy Mode. A:1 Setup: to play easy mode, attach it to Siege of Middle-earth. A:2 Ignore the Forced effect on Siege of Middle-earth during even-numbered rounds (505019:forced:1 reads the flag).
  { id: "506068:setup:1", cardCode: "506068", lines: ["506068:A:1"], timing: "setup", instructions: [{ verb: "AttachCard", to: "named", name: "Siege of Middle-earth" }] },
  { id: "506068:constant:1", cardCode: "506068", lines: ["506068:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "easyMode", amount: 1, ...WHILE, target: "table" }] },
  // 506069 The Ring Stays in the Shire. A:1 Setup: a Hobbit hero if able carries The One Ring, Tempting side up; the Shire set builds the encounter deck; the objective flips into the staging area.
  {
    id: "506069:setup:1",
    cardCode: "506069",
    lines: ["506069:A:1"],
    timing: "setup",
    instructions: [
      { verb: "Pick", pick: { type: "hero", control: "any", trait: "Hobbit" }, when: { kind: "canPick", pick: { type: "hero", control: "any", trait: "Hobbit" } } },
      { verb: "Pick", pick: { type: "hero", control: "any" }, when: { kind: "not", condition: { kind: "canPick", pick: { type: "hero", control: "any", trait: "Hobbit" } } } },
      { verb: "AttachObjectiveTo", code: "505044", card: "picked" },
      { verb: "TriggerRingAttached" },
      { verb: "ShuffleSetAsideSet", set: "The Mirror of Galadriel - Shire" },
      { verb: "ShuffleEncounterDeck" },
      { verb: "FlipIntoStaging" },
    ],
  },
  // B:1 Forced: After your active location is explored, place 2 Threat tokens here and retreat 2. The Ring-lord player may exhaust The One Ring to cancel the retreat 2.
  {
    id: "506069:forced:1",
    cardCode: "506069",
    lines: ["506069:B:1"],
    timing: "forced",
    trigger: "activeExplored",
    subject: { type: "location", control: "any" },
    instructions: [
      { verb: "PlaceAttributeToken", stat: "threat", amount: 2 },
      { verb: "Choose", who: "ringLord", options: [{ id: "cancel", requires: { kind: "canPick", pick: RING_READY }, instructions: [{ verb: "Pick", pick: RING_READY }, { verb: "Exhaust", target: { kind: "picked" } }] }, { id: "retreat", instructions: [retreat(2)] }] },
    ],
  },
  // 506070 Barrow Wights (Wave 1): Setup from the collection (Fog on the Barrow-downs). B:1 X is 6 plus 2 Per Player. B:2 Forced: After a Wight enemy attacks and does not destroy a character, either the defending player retreats 2 or that enemy cannot take damage until the end of the round.
  { id: "506070:setup:1", cardCode: "506070", lines: ["506070:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave1", codes: ["148011", "148011", "148013", "148013", "148013", "148012", "148012", "148012"] }] },
  { id: "506070:constant:1", cardCode: "506070", lines: ["506070:B:1"], timing: "constant", instructions: [hitPoints(6, 2)] },
  {
    id: "506070:forced:1",
    cardCode: "506070",
    lines: ["506070:B:2"],
    timing: "forced",
    trigger: "attackResolved",
    subject: { type: "enemy", control: "any", trait: "Wight" },
    condition: { kind: "not", condition: { kind: "attackDestroyed" } },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat", instructions: [retreat(2)] }, { id: "protect", instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "endOfRound", target: "subject" }] }] }],
  },
  // 506071 Bree Lowlifes (Wave 2): Setup from the collection (Murder at the Prancing Pony), the 5 Suspect enemies set aside. B:1 When Revealed: add 1 random set-aside Suspect to the staging area; it loses "Cannot have attachments" while The Boss is in play (a -1 against the printed flag); attach The Boss to it, a Title attachment.
  { id: "506071:setup:1", cardCode: "506071", lines: ["506071:A:1"], timing: "setup", instructions: [{ verb: "BuildWaveDeck", wave: "wave2", codes: ["50723", "50723", "50723", "50724", "50724", "50725", "50725", "50725"], aside: ["50709", "50710", "50711", "50712", "50713"] }] },
  {
    id: "506071:whenRevealed:1",
    cardCode: "506071",
    lines: ["506071:B:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "AddSetAsideToStaging", trait: "Suspect", random: true },
      { verb: "Pick", pick: { type: "enemy", control: "any", trait: "Suspect", staging: true } },
      { verb: "ModifyStat", stat: "cannotHaveAttachments", amount: -1, ...WHILE, target: "picked" },
      { verb: "AttachSelfToPicked", unlimited: true },
      { verb: "ShowSideB" },
    ],
  },
  {
    id: "506071:constant:1",
    cardCode: "506071",
    lines: ["506071:B:1"],
    timing: "constant",
    instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Title" }],
  },
  // "Attached enemy gains the Wave 2 and Commander traits, and gets +3 Per Player hit points": only while the host is an enemy.
  {
    id: "506071:constant:2",
    cardCode: "506071",
    lines: ["506071:B:1"],
    timing: "constant",
    condition: { kind: "matches", card: "host", pick: { type: "enemy", control: "any", staging: true } },
    instructions: [{ verb: "GrantTrait", trait: "Wave 2" }, { verb: "GrantTrait", trait: "Commander" }, { verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: 3 }, ...WHILE, target: "host" }],
  },
  // "Forced: After a player raises their threat from a card effect, they retreat 2": not the refresh raise nor a failed quest's.
  { id: "506071:forced:1", cardCode: "506071", lines: ["506071:B:1"], timing: "forced", trigger: "threatRaisedByEffect", instructions: [retreat(2)] },
  // "Forced: When attached enemy is destroyed, remove The Boss from the game."
  { id: "506071:forced:2", cardCode: "506071", lines: ["506071:B:1"], timing: "forced", trigger: "enemyDestroyed", subject: "host", instructions: [{ verb: "RemoveSourceFromGame" }] },

  // 506073 Oatbarton Gate. A:1 Travel: return an enemy engaged with you to the staging area; until the end of the round it makes no engagement checks and is considered engaged with you, so it attacks you from the staging area (the Pick is the Travel cost: with no enemy engaged with the traveler the players cannot travel here, mirrorTravelUnpayable).
  { id: "506073:travel:1", cardCode: "506073", lines: ["506073:A:1"], timing: "travel", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "ReturnToStaging", target: { kind: "picked" } }, { verb: "KeepEngagedWith" }] },
  // A:2 Shadow: Place 1 Threat token on The Ring Stays in the Shire (3 tokens if you do not have an active location). 
  {
    id: "506073:shadow:1",
    cardCode: "506073",
    lines: ["506073:A:2"],
    timing: "shadow",
    instructions: [{ verb: "Pick", pick: SHIRE }, { verb: "PlaceAttributeToken", stat: "threat", target: "picked", amount: 1, when: ACTIVE }, { verb: "PlaceAttributeToken", stat: "threat", target: "picked", amount: 3, when: NO_ACTIVE }],
  },
  // 506074 The Hill. A:1 From round 5 the next player with an opportunity to travel must travel here, if able. A:2 Travel: shuffle the encounter discard pile into the encounter deck and discard the top X cards, X the Threat tokens on The Ring Stays in the Shire; each player chooses a different treachery discarded in this way and reveals it.
  { id: "506074:constant:1", cardCode: "506074", lines: ["506074:A:1"], timing: "constant", condition: { kind: "any", conditions: [{ kind: "round", is: 5 }, { kind: "round", is: 6 }] }, instructions: [{ verb: "Restrict", what: "travelOnly" }] },
  {
    id: "506074:travel:1",
    cardCode: "506074",
    lines: ["506074:A:2"],
    timing: "travel",
    instructions: [
      { verb: "ShuffleEncounterDiscard" },
      { verb: "Pick", pick: SHIRE },
      { verb: "DiscardEncounterTop", count: { stat: "threat", of: "picked" } },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: { type: "treachery", control: "any", from: "encounterDiscard", discardedHere: true, different: true } }, { verb: "RevealCard" }] },
    ],
  },
  // 506075 Green Hill Country. A:1 Travel: Retreat 5; you may exhaust any number of characters to reduce this retreat value by their combined Defense. A:2 Shadow: Either the Ring-lord player exhausts The One Ring, or the attacking enemy gets +3 Attack.
  {
    id: "506075:travel:1",
    cardCode: "506075",
    lines: ["506075:A:1"],
    timing: "travel",
    instructions: [
      { verb: "Each", pick: { ...MINE, state: "ready" }, upTo: "any", instructions: [{ verb: "Exhaust", target: { kind: "picked" } }, { verb: "AddToX", amount: { stat: "defense", of: "picked" } }] },
      { verb: "Retreat", amount: { x: true, times: -1, plus: 5 } },
    ],
  },
  {
    id: "506075:shadow:1",
    cardCode: "506075",
    lines: ["506075:A:2"],
    timing: "shadow",
    instructions: [
      {
        verb: "Choose",
        who: "ringLord",
        options: [{ id: "exhaust", requires: { kind: "canPick", pick: RING_READY }, instructions: [{ verb: "Pick", pick: RING_READY }, { verb: "Exhaust", target: { kind: "picked" } }] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] }],
      },
    ],
  },
  // 506076 The High Hay. A:1 Travel: Deal 1 shadow card to an enemy engaged with you. A:2 Shadow: Retreat 2 (retreat 4 instead if you do not have an active location).
  { id: "506076:travel:1", cardCode: "506076", lines: ["506076:A:1"], timing: "travel", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "DealShadowTo", target: "picked" }] },
  { id: "506076:shadow:1", cardCode: "506076", lines: ["506076:A:2"], timing: "shadow", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat2", requires: ACTIVE, instructions: [retreat(2)] }, { id: "retreat4", requires: NO_ACTIVE, instructions: [retreat(4)] }] }] },
  // 506077 North Farthing. A:1 Forced: After it becomes your active location, either exhaust a Ranger character you control, or search the encounter deck and discard pile for a copy of Wraiths from the North and reveal it (shuffle the encounter deck if searched). A:2 Shadow as the Farthings.
  {
    id: "506077:forced:1",
    cardCode: "506077",
    lines: ["506077:A:1"],
    timing: "forced",
    trigger: "becameActive",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "exhaust", requires: { kind: "canPick", pick: { ...MINE, trait: "Ranger" } }, instructions: [{ verb: "Pick", pick: { ...MINE, trait: "Ranger" } }, { verb: "Exhaust", target: { kind: "picked" } }] },
          { id: "search", instructions: [{ verb: "SearchReveal", title: "Wraiths from the North", who: "actor" }, { verb: "ShuffleEncounterDeck" }] },
        ],
      },
    ],
  },
  { id: "506077:shadow:1", cardCode: "506077", lines: ["506077:A:2"], timing: "shadow", instructions: FARTHING_SHADOW },
  // 506078 Farthing. A:1 Travel: discard 2 random cards from your hand; you may search your deck or collection for Farmer Maggot or a Creature ally of printed cost 2 or less and put it into play under your control; shuffle your deck if searched.
  {
    id: "506078:travel:1",
    cardCode: "506078",
    lines: ["506078:A:1"],
    timing: "travel",
    instructions: [
      { verb: "DiscardRandomFromHand", amount: 2 },
      MAY_SEARCH({ verb: "SearchForAlly", matches: [{ name: "Farmer Maggot" }, { trait: "Creature", maxCost: 2 }], deck: true, collection: true }),
    ],
  },
  // 506079 Farthing. A:1 Travel: exhaust all ready attachments you control; if you exhausted at least 3, you may search your deck for an Item attachment and add it to your hand (put it into play instead if it has the Pipe trait), shuffle if searched.
  {
    id: "506079:travel:1",
    cardCode: "506079",
    lines: ["506079:A:1"],
    timing: "travel",
    instructions: [
      // X holds the number of ready attachments before they are exhausted: the number the effect exhausts.
      { verb: "AddToX", amount: { count: READY_ATTACHMENTS } },
      { verb: "ExhaustEach", pick: READY_ATTACHMENTS },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "search", requires: { kind: "x", min: 3 }, instructions: ITEM_SEARCH },
          // Declining is always possible, so the choice is no Travel cost the players could fail to pay (rr.travel): below 3 only it is left, and it runs without a question.
          { id: "decline", instructions: [] },
        ],
      },
    ],
  },
  // 506080 Farthing. A:1 Travel: raise your threat by 5; you may search your deck, collection or unearned boons for a unique Hobbit ally and put it into play under your control (the boon is not earned); shuffle if searched.
  {
    id: "506080:travel:1",
    cardCode: "506080",
    lines: ["506080:A:1"],
    timing: "travel",
    instructions: [{ verb: "RaiseThreat", amount: 5, who: "actor" }, MAY_SEARCH({ verb: "SearchForAlly", matches: [{ trait: "Hobbit", unique: true }], deck: true, collection: true, boons: true })],
  },
  { id: "506078:shadow:1", cardCode: "506078", lines: ["506078:A:2"], timing: "shadow", instructions: FARTHING_SHADOW },
  { id: "506079:shadow:1", cardCode: "506079", lines: ["506079:A:2"], timing: "shadow", instructions: FARTHING_SHADOW },
  { id: "506080:shadow:1", cardCode: "506080", lines: ["506080:A:2"], timing: "shadow", instructions: FARTHING_SHADOW },
  // 506084 Wolves from the East. A:1 When Revealed: each player with a Northeast, East or Southeast active location resolves 3 times: either deal a shadow card to an enemy with no shadow cards, or deal 1 damage to a hero they control.
  {
    id: "506084:whenRevealed:1",
    cardCode: "506084",
    lines: ["506084:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: Array.from({ length: 3 }, () => ({
          verb: "Choose" as const,
          who: "actor" as const,
          options: [
            { id: "shadow", requires: { kind: "all" as const, conditions: [directions("Northeast", "East", "Southeast"), { kind: "canPick" as const, pick: NO_SHADOW_ENEMY }] }, instructions: [{ verb: "Pick" as const, pick: NO_SHADOW_ENEMY }, { verb: "DealShadowTo" as const, target: "picked" as const, inPlay: true as const }] },
            { id: "damage", requires: directions("Northeast", "East", "Southeast"), instructions: [{ verb: "Pick" as const, pick: { type: "hero" as const, control: "you" as const } }, { verb: "DamageCard" as const, amount: 1, target: "picked" as const }] },
          ],
        })),
      },
    ],
  },
  // 506090 Sneak Attack. A:1 Cannot be canceled. A:2 When Revealed: the player who revealed it must deal 4 damage to a hero they control, discard 3 random cards from their hand and raise their threat by 5.
  { id: "506090:whenRevealed:1", cardCode: "506090", lines: ["506090:A:1", "506090:A:2"], timing: "whenRevealed", uncancelable: ALWAYS, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you" } }, { verb: "DamageCard", amount: 4, target: "picked" }, { verb: "DiscardRandomFromHand", amount: 3 }, { verb: "RaiseThreat", amount: 5 }] },
];
