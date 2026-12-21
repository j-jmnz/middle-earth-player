import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The player boons of The Mirror of Galadriel (505009 to 505018, 506063 to 506067): player cards earned in a game and put into play from the Mirror log (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json). B, "the number of boons you have earned", is the size of the actor's Mirror log (`mirrorBoons`, `fiveBoons`).
const VICTORY = { kind: "addSelfToVictory" } as const;
const FIVE_BOONS: Condition = { kind: "mirror", is: "fiveBoons" };
const ONLY_PLAYER: Condition = { kind: "not", condition: { kind: "count", pick: { type: "player", control: "any" }, min: 2 } };
const MY_HERO = { type: "hero", control: "you" } as const satisfies PickSpec;
const MY_CHARACTERS = { type: "character", control: "you" } as const satisfies PickSpec;
const IN_MY_DECK = { type: "card", control: "you", from: "deck" } as const satisfies PickSpec;
// "Attached hero ...": the bonus holds only while the host is a hero (a turncoat host is an enemy: alep.turncoat-characters).
const HOST_HERO: Condition = { kind: "matches", card: "host", pick: { type: "hero", control: "any" } };
const stat = (code: string, statName: "willpower" | "attack" | "defense", amount: number, when?: Condition): Instruction => ({ verb: "ModifyStat", stat: statName, amount, until: "whileSourceInPlay", target: "host", ...(when ? { when } : {}) });
const RING_LORD_MAY: Instruction = {
  verb: "Choose",
  who: "ringLord",
  options: [
    { id: "exhaust", requires: { kind: "canPick", pick: { type: "objective", control: "any", names: ["The One Ring"], state: "ready" } }, instructions: [{ verb: "Pick", pick: { type: "objective", control: "any", names: ["The One Ring"], state: "ready" } }, { verb: "Exhaust", target: { kind: "picked" } }, { verb: "CutRetreat", amount: 2 }] },
    { id: "decline", instructions: [] },
  ],
};

export const BOON_RECORDS: readonly Effect[] = [
  // 505009 Ring-bound Soldiers. A:2 Response: when you would trigger retreat X, the Ring-lord player may exhaust The One Ring to reduce X by 2 (the Retreat verb offers it before it places the progress: mirror/boons.ts).
  { id: "505009:response:1", cardCode: "505009", lines: ["505009:A:2"], timing: "response", trigger: "retreatTriggered", instructions: [RING_LORD_MAY] },
  // 505010 Chance Meeting. A:2 Action: add it to the victory display to search your deck for a card and add it to your hand, shuffle; with 5 or more boons you may play or put into play that card for no cost instead.
  {
    id: "505010:action:1",
    cardCode: "505010",
    lines: ["505010:A:2"],
    timing: "action",
    cost: VICTORY,
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "hand", instructions: [{ verb: "Pick", pick: IN_MY_DECK }, { verb: "MovePicked", to: "hand" }, { verb: "ShuffleDeck" }] },
          { id: "play", requires: { kind: "all", conditions: [FIVE_BOONS, { kind: "canPick", pick: IN_MY_DECK }] }, instructions: [{ verb: "PlayFrom", pick: IN_MY_DECK, free: true, shuffleFirst: true }] },
          { id: "putIntoPlay", requires: { kind: "all", conditions: [FIVE_BOONS, { kind: "canPick", pick: IN_MY_DECK }] }, instructions: [{ verb: "Pick", pick: IN_MY_DECK }, { verb: "PutIntoPlay", card: "picked", who: "actor" }, { verb: "ShuffleDeck" }] },
        ],
      },
    ],
  },
  // 505011 Drop of Miruvor. A:2 Action: add it to the victory display to (choose 1): ready the attached hero, add 1 resource to its pool, draw 2 cards, or reduce your threat by 3.
  {
    id: "505011:action:1",
    cardCode: "505011",
    lines: ["505011:A:2"],
    timing: "action",
    cost: VICTORY,
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "ready", instructions: [{ verb: "Ready", target: "host" }] },
          { id: "resource", instructions: [{ verb: "AddResources", amount: 1, to: "host" }] },
          { id: "draw", instructions: [{ verb: "Draw", amount: 2 }] },
          { id: "threat", instructions: [{ verb: "LowerThreat", amount: 3, who: "actor" }] },
        ],
      },
    ],
  },
  // 505012 Mallorn Bow. A:1 Attach to a hero, Restricted (a keyword of the card), Limit 1 per hero. A:2 The attached hero gains ranged and +1 Attack (+2 if you are the only player).
  { id: "505012:constant:1", cardCode: "505012", lines: ["505012:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, limitPerHost: true }] },
  {
    id: "505012:constant:2",
    cardCode: "505012",
    lines: ["505012:A:2"],
    timing: "constant",
    condition: HOST_HERO,
    instructions: [{ verb: "ModifyStat", stat: "ranged", amount: 1, until: "whileSourceInPlay", target: "host" }, stat("505012", "attack", 1), stat("505012", "attack", 1, ONLY_PLAYER)],
  },
  // 505013 The Lady's Favor. A:2 The attached hero gets +1 Willpower, +1 Attack and +1 Defense (+2 each with 5 or more boons).
  {
    id: "505013:constant:2",
    cardCode: "505013",
    lines: ["505013:A:2"],
    timing: "constant",
    condition: HOST_HERO,
    instructions: [stat("505013", "willpower", 1), stat("505013", "attack", 1), stat("505013", "defense", 1), stat("505013", "willpower", 1, FIVE_BOONS), stat("505013", "attack", 1, FIVE_BOONS), stat("505013", "defense", 1, FIVE_BOONS)],
  },
  // 505014 A New Alliance. A:1 Attach to a hero, Limit 1 per player. A:2 Each character you control gets +1 Defense (and +1 Attack with 5 or more boons).
  { id: "505014:constant:1", cardCode: "505014", lines: ["505014:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, limitPerPlayer: true }] },
  {
    id: "505014:constant:2",
    cardCode: "505014",
    lines: ["505014:A:2"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: MY_CHARACTERS },
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: MY_CHARACTERS, when: FIVE_BOONS },
    ],
  },
  // 505015 Flask of Miruvor. A:2 Action: add it to the victory display to choose up to 3 copies of Drop of Miruvor in the victory display and attach them to heroes you control.
  {
    id: "505015:action:1",
    cardCode: "505015",
    lines: ["505015:A:2"],
    timing: "action",
    cost: VICTORY,
    instructions: [{ verb: "Each", pick: { type: "card", control: "any", from: "victory", names: ["Drop of Miruvor"] }, upTo: 3, instructions: [{ verb: "Pick", pick: { ...MY_HERO, hostForPicked: true } }, { verb: "AttachPicked" }] }],
  },
  // 505016 Eagles are Coming!. A:1 Attach to a hero, Limit 1 per player. A:2 Action: in the 6th round, add it to the victory display to search your collection for an Eagle ally and put it into play under any player's control, once more for each hero in your discard pile.
  { id: "505016:constant:1", cardCode: "505016", lines: ["505016:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, limitPerPlayer: true }] },
  {
    id: "505016:action:1",
    cardCode: "505016",
    lines: ["505016:A:2"],
    timing: "action",
    condition: { kind: "round", is: 6 },
    cost: VICTORY,
    instructions: [{ verb: "Repeat", times: { count: { type: "hero", control: "you", from: "discard" }, plus: 1 }, instructions: [{ verb: "TakeAllyFromCollection", trait: "Eagle", picked: true }, { verb: "PutIntoPlay", card: "picked", who: "choose" }] }],
  },
  // 505017 The Will of Ilúvatar. A:1 Attach to your play area, Limit 1 per player. A:2 Response: when you declare an attack against a Villain enemy, it gets -X Defense for that attack, X the boons you have earned; Villain enemies cannot be immune to this effect (mirror/boons.ts).
  { id: "505017:constant:1", cardCode: "505017", lines: ["505017:A:1"], timing: "constant", instructions: [{ verb: "PlayInto", into: "playArea", limitPerPlayer: true }] },
  {
    id: "505017:response:1",
    cardCode: "505017",
    lines: ["505017:A:2"],
    timing: "response",
    trigger: "declaredAttacker",
    subject: MY_CHARACTERS,
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Villain" } },
    instructions: [{ verb: "ModifyStat", stat: "defense", amount: { mirrorBoons: true, negative: true }, until: "endOfAttack", target: "other" }],
  },
  // 505018 Word of Healing. A:2 Action: add it to the victory display to choose a hero in any player's discard pile and put it into play under its owner's control, which may then attach up to 2 attachments from their discard pile to it.
  {
    id: "505018:action:1",
    cardCode: "505018",
    lines: ["505018:A:2"],
    timing: "action",
    cost: VICTORY,
    condition: { kind: "canPick", pick: { type: "hero", control: "any", from: "discard" } },
    instructions: [
      { verb: "Pick", pick: { type: "hero", control: "any", from: "discard" } },
      { verb: "PutIntoPlay", card: "picked", who: "owner" },
      { verb: "AttachDiscarded", upTo: 2 },
    ],
  },
  // 506063 Tookish Defenders. A:1 +2 Attack and +2 Defense while you are engaged with an enemy whose engagement cost is higher than your threat. A:2 Response: after you exhaust it, remove 1 progress from your active location.
  {
    id: "506063:constant:1",
    cardCode: "506063",
    lines: ["506063:A:1"],
    timing: "constant",
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", engaged: "you", aboveThreat: true } },
    instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "defense", amount: 2, until: "whileSourceInPlay", target: "self" }],
  },
  {
    id: "506063:response:1",
    cardCode: "506063",
    lines: ["506063:A:2"],
    timing: "response",
    trigger: "exhausted",
    subject: "self",
    // "After you exhaust": an exhaust that an encounter card's effect makes notes that card as `other` (mirror/events.ts exhaustedBy), which `byYou` leaves out.
    condition: { kind: "all", conditions: [{ kind: "canPick", pick: { type: "location", control: "you", active: true, progress: true } }, { kind: "mirror", is: "byYou" }] },
    instructions: [{ verb: "Pick", pick: { type: "location", control: "you", active: true, progress: true } }, { verb: "RemoveProgressFrom", amount: 1, target: "picked" }],
  },
  // 506064 Fireworks. A:2 Action: add it to the victory display to choose a player and discard all shadow cards dealt to all enemies engaged with that player.
  {
    id: "506064:action:1",
    cardCode: "506064",
    lines: ["506064:A:2"],
    timing: "action",
    cost: VICTORY,
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", hasShadow: true } },
    instructions: [{ verb: "Pick", pick: { type: "player", control: "any", hasShadow: true } }, { verb: "Each", pick: { type: "enemy", control: "any", engagedWith: "picked" }, instructions: [{ verb: "DiscardShadowOf", target: "picked", all: true }] }],
  },
  // 506065 Supplies from Bree. A:1 Attach to your play area. A:2 Response: when it enters play, place 5 resource tokens on it. A:3 Action: remove 1 resource token from it to heal 1 damage from a character; with none left, add it to the victory display.
  { id: "506065:constant:1", cardCode: "506065", lines: ["506065:A:1"], timing: "constant", instructions: [{ verb: "PlayInto", into: "playArea" }] },
  { id: "506065:response:1", cardCode: "506065", lines: ["506065:A:2"], timing: "response", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "PlaceResourceTokens", amount: 5, on: "self" }] },
  {
    id: "506065:action:1",
    cardCode: "506065",
    lines: ["506065:A:3"],
    timing: "action",
    cost: { kind: "resources", amount: 1, from: "self" },
    condition: { kind: "canPick", pick: { type: "character", control: "any", damaged: true } },
    instructions: [
      { verb: "Pick", pick: { type: "character", control: "any", damaged: true } },
      { verb: "Heal", amount: 1, target: "picked" },
      { verb: "AddToVictory", target: "self", when: { kind: "less", left: { stat: "resources", of: "self" }, right: 1 } },
    ],
  },
  // 506066 Paladin Took II. A:1 Each enemy in play gets +5 engagement cost. A:2 Response: when you engage a non-unique enemy with an engagement cost higher than your threat, exhaust it; then that enemy cannot attack you this round.
  { id: "506066:constant:1", cardCode: "506066", lines: ["506066:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: 5, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } }] },
  {
    id: "506066:response:1",
    cardCode: "506066",
    lines: ["506066:A:2"],
    timing: "response",
    trigger: "engaged",
    eventSeat: "you",
    condition: { kind: "matches", card: "subject", pick: { type: "enemy", control: "any", nonUnique: true, aboveThreat: true } },
    cost: { kind: "exhaustSelf" },
    instructions: [{ verb: "ModifyStat", stat: "cannotAttack", amount: 1, until: "endOfRound", target: "subject" }],
  },
  // 506067 Organized Defense. A:1 Attach to a hero, Limit 1 per player. A:2 Response: add it to the victory display to cancel X progress just placed on the main quest, X the boons you have earned.
  { id: "506067:constant:1", cardCode: "506067", lines: ["506067:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, limitPerPlayer: true }] },
  // "Progress just placed on the main quest": every stage here has Defense, so progress reaches the main quest as a Defense stage's excess Threat or as a retreat's excess (`progressPlacedOnMain`, its amount the progress the stage kept); X is capped by it.
  { id: "506067:response:1", cardCode: "506067", lines: ["506067:A:2"], timing: "response", trigger: "progressPlacedOnMain", cost: VICTORY, instructions: [{ verb: "RemoveProgressFromQuest", amount: { mirrorBoons: "cappedByX" }, current: true }] },
];
