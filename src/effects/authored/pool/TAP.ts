import type { Effect } from "../../../catalog/boundary.ts";

// Records for the TAP player cards whose lines no template reads (data/cards/TAP.json): A Long-extended Party's The Aldburg Plot, fan-made
// (docs/brief.md, Fan-made content; readings in docs/brief.md, Player card readings). An id here that a template also produces replaces the
// generated record; list it in REPLACES.

// "An enemy that shares a Trait with an enemy in the victory display" (Buckland Shirriff, Horn-call of Buckland): the enemy just added to the staging area or engaged, never one in the display.
const SHARES_WITH_VICTORY = { type: "enemy", control: "any", sharesTraitWithVictory: true } as const;
// "A Hobbit ally leaves play" (There and Back Again): any player's.
const HOBBIT_ALLY = { type: "ally", control: "any", trait: "Hobbit" } as const;
// A location in the staging area the players may travel to that a player card effect can reach (Widfast: an Aldburg location is immune to player card effects).
const TRAVEL_TARGET = { type: "location", control: "any", stagingOnly: true, affectable: true, travelable: true } as const;
// A non-unique enemy in play that a player card effect can reach (Fear! Fire! Foes!).
const FEARED_ENEMY = { type: "enemy", control: "any", staging: true, nonUnique: true, affectable: true } as const;
// A copy of the ally that left play (the card itself too) in the actor's hand or discard pile (There and Back Again).
const COPY_IN_HAND = { type: "card", control: "you", from: "hand", cardType: "ally", sameTitleAs: "subject" } as const;
const COPY_IN_DISCARD = { type: "card", control: "you", from: "discard", cardType: "ally", sameTitleAs: "subject" } as const;
// A treachery card, any player's (Weep No More!).
const TREACHERY = { type: "treachery", control: "any" } as const;

export const RECORDS: readonly Effect[] = [
  // 301001 Fatty Bolger: the threat is reduced after the heroes are placed (rr.threat-threat-dial: never below 0).
  { id: "301001:setup:1", cardCode: "301001", lines: ["301001:A:1"], timing: "setup", instructions: [{ verb: "LowerThreat", amount: 2, who: "actor" }] },
  // The raise and the exhaust are the costs; the revealed non-unique enemy is canceled and goes to the victory display, so none of its effects resolve and no other card replaces it (rr.cancel).
  {
    id: "301001:response:1",
    cardCode: "301001",
    lines: ["301001:A:2"],
    timing: "response",
    trigger: "encounterRevealed",
    subject: { type: "enemy", control: "any", nonUnique: true },
    limit: "oncePerGameGroup",
    cost: [{ kind: "raiseThreat", amount: 4 }, { kind: "exhaustSelf" }],
    instructions: [{ verb: "CancelEffect" }, { verb: "MoveEncounterCard", card: "subject", to: "victory" }],
  },
  // 301002 Widfast: the ally is taken from the collection into the hand, costs 2 less (never below 0) in the first round only; the Travel Action travels as a second active location, after the Travel cost of the location is paid.
  { id: "301002:setup:1", cardCode: "301002", lines: ["301002:A:1"], timing: "setup", instructions: [{ verb: "TakeAllyFromCollection", trait: "Creature", reduceCost: 2 }] },
  {
    id: "301002:action:1",
    cardCode: "301002",
    lines: ["301002:A:2"],
    timing: "action",
    cost: { kind: "resources", amount: 1, from: "self" },
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Travel" }, { kind: "count", pick: { type: "location", control: "any", active: true }, min: 1, max: 1 }, { kind: "canPick", pick: TRAVEL_TARGET }] },
    instructions: [{ verb: "Pick", pick: TRAVEL_TARGET }, { verb: "TravelAsSecond" }],
  },
  // 301003 Lily Cotton: the values are read as the ability resolves and stay to the end of the phase; at the end of the phase the ally, if it is still in play, returns to its owner's hand.
  {
    id: "301003:action:1",
    cardCode: "301003",
    lines: ["301003:A:1"],
    timing: "action",
    limit: "oncePerPhase",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "canPick", pick: { ...HOBBIT_ALLY, other: true } },
    instructions: [
      { verb: "Pick", pick: { ...HOBBIT_ALLY, other: true } },
      { verb: "Ready", target: "picked" },
      { verb: "ModifyStat", stat: "willpower", amount: { stat: "willpower", of: "self" }, until: "endOfPhase", target: "picked" },
      { verb: "ModifyStat", stat: "attack", amount: { stat: "attack", of: "self" }, until: "endOfPhase", target: "picked" },
      { verb: "ModifyStat", stat: "defense", amount: { stat: "defense", of: "self" }, until: "endOfPhase", target: "picked" },
      { verb: "Delay", until: "endOfPhase", subject: "picked", instructions: [{ verb: "ReturnToHand", when: { kind: "matches", card: "picked", inPlay: true } }] },
    ],
  },
  // 301005 There and Back Again: the copy is searched for in the hand and in the discard pile (the card that just left play counts); the actor chooses who controls it.
  {
    id: "301005:response:1",
    cardCode: "301005",
    lines: ["301005:A:2"],
    timing: "response",
    trigger: "leftPlay",
    subject: HOBBIT_ALLY,
    cost: { kind: "playEvent" },
    condition: { kind: "any", conditions: [{ kind: "canPick", pick: COPY_IN_HAND }, { kind: "canPick", pick: COPY_IN_DISCARD }] },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "hand", requires: { kind: "canPick", pick: COPY_IN_HAND }, instructions: [{ verb: "Pick", pick: COPY_IN_HAND }, { verb: "PutIntoPlay", card: "picked", who: "choose" }] },
          { id: "discard", requires: { kind: "canPick", pick: COPY_IN_DISCARD }, instructions: [{ verb: "Pick", pick: COPY_IN_DISCARD }, { verb: "PutIntoPlay", card: "picked", who: "choose" }] },
        ],
      },
    ],
  },
  // 301004 A Lesson in Caution: "Then" the choice, once the draw resolved (rr.then).
  {
    id: "301004:action:1",
    cardCode: "301004",
    lines: ["301004:A:2"],
    timing: "action",
    instructions: [
      { verb: "Draw", amount: 1 },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "threat", requires: { kind: "thenResolves" }, instructions: [{ verb: "LowerThreat", amount: 2, who: "actor" }] },
          { id: "secrecy", requires: { kind: "thenResolves" }, instructions: [{ verb: "GrantNextSecrecy", amount: 1 }] },
        ],
      },
    ],
  },
  // 301006 Buckland Shirriff: put into play from the hand, not played: no cost and no Devoted check.
  {
    id: "301006:response:1",
    cardCode: "301006",
    lines: ["301006:A:2"],
    timing: "response",
    trigger: "addedToStaging",
    subject: SHARES_WITH_VICTORY,
    fromHand: true,
    cost: { kind: "resources", amount: 1, sphere: "lore" },
    condition: { kind: "matches", card: "self", pick: { type: "ally", control: "any", intoPlay: true } },
    instructions: [{ verb: "PutIntoPlay" }],
  },
  // 301007 Weep No More!: Limit 3 in the victory display (the event's own addition is the cost, the text before "to": with the display full the cost cannot be paid and the Response is not offered, rr.cost); after the When Revealed effect of a treachery resolves (the reveal frame hears it before the card is discarded), or the shadow effect of one resolves, the event and the treachery go to the victory display.
  { id: "301007:constant:1", cardCode: "301007", lines: ["301007:A:1"], timing: "constant", instructions: [{ verb: "VictoryLimit", copies: 3 }] },
  {
    id: "301007:response:1",
    cardCode: "301007",
    lines: ["301007:A:2"],
    timing: "response",
    trigger: "revealed",
    subject: TREACHERY,
    notCanceled: true,
    cost: [{ kind: "playEvent" }, { kind: "addSelfToVictory", fromHand: true }],
    instructions: [{ verb: "AddToVictory", target: "subject" }],
  },
  {
    id: "301007:response:2",
    cardCode: "301007",
    lines: ["301007:A:2"],
    timing: "response",
    trigger: "shadowEffectResolved",
    subject: { type: "enemy", control: "any" },
    condition: { kind: "matches", card: "other", pick: TREACHERY },
    cost: [{ kind: "playEvent" }, { kind: "addSelfToVictory", fromHand: true }],
    instructions: [{ verb: "AddToVictory", target: "other" }],
  },
  // 301008 Fear! Fire! Foes!: the attribute is set to 0 (rr.modifiers: a set modifier overrides the others); the play restriction is checked as the event is played (rr.play-restrictions-and-permissions).
  { id: "301008:constant:1", cardCode: "301008", lines: ["301008:A:1"], timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition: { kind: "count", pick: { type: "hero", control: "you", trait: "Warrior" }, max: 0 } }] },
  {
    id: "301008:action:1",
    cardCode: "301008",
    lines: ["301008:A:2"],
    timing: "action",
    condition: { kind: "canPick", pick: FEARED_ENEMY },
    instructions: [
      { verb: "Pick", pick: FEARED_ENEMY },
      {
        verb: "Choose",
        who: "actor",
        options: (["threat", "attack", "defense"] as const).map((stat) => ({ id: stat, instructions: [{ verb: "SetStatUntil" as const, stat, value: 0, until: "endOfPhase" as const, target: "picked" as const }] })),
      },
    ],
  },
  // 301009 Horn-call of Buckland: "Then" the -1/-1 only if the hero readied (rr.then, faq.next-player).
  { id: "301009:constant:1", cardCode: "301009", lines: ["301009:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", host: { kind: "hero" }, hosts: [{ type: "hero", control: "any", sphere: "lore" }, { type: "hero", control: "any", trait: "Hobbit" }] }] },
  {
    id: "301009:response:1",
    cardCode: "301009",
    lines: ["301009:A:2"],
    timing: "response",
    trigger: "engaged",
    eventSeat: "you",
    subject: SHARES_WITH_VICTORY,
    cost: { kind: "exhaustSelf" },
    instructions: [
      { verb: "Ready", target: "host" },
      { verb: "ModifyStat", stat: "attack", amount: 1, subtract: true, until: "endOfRound", target: "subject", when: { kind: "thenResolves" } },
      { verb: "ModifyStat", stat: "defense", amount: 1, subtract: true, until: "endOfRound", target: "subject", when: { kind: "thenResolves" } },
    ],
  },
  // 301010 Young Tom: a constant that holds in the round he entered play (a mark until the end of the round), for the engagement checks (rr.optional-engagement).
  { id: "301010:triggered:1", cardCode: "301010", lines: ["301010:A:1"], timing: "triggered", trigger: "enteredPlay", subject: "self", instructions: [{ verb: "ModifyStat", stat: "enteredThisRound", amount: 1, until: "endOfRound", target: "self" }] },
  {
    id: "301010:constant:1",
    cardCode: "301010",
    lines: ["301010:A:1"],
    timing: "constant",
    condition: { kind: "flag", stat: "enteredThisRound", holder: "self" },
    instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: 5, until: "whileSourceInPlay", target: "enemies" }],
  },
  // 301011 Gavin: the surge, the resource and the discard of the next card are independent parts ("and"); the surge is a real Surge (alep.errata.301011).
  {
    id: "301011:response:1",
    cardCode: "301011",
    lines: ["301011:A:2"],
    timing: "response",
    trigger: "encounterRevealed",
    cost: { kind: "exhaustSelf" },
    condition: { kind: "not", condition: { kind: "matches", card: "subject", pick: { type: "card", control: "any", keyword: "surge" } } },
    instructions: [
      { verb: "ModifyStat", stat: "gainsSurge", amount: 1, until: "endOfRound", target: "subject" },
      { verb: "Pick", pick: { type: "hero", control: "you", trait: "Scout", poolReach: true }, when: { kind: "canPick", pick: { type: "hero", control: "you", trait: "Scout", poolReach: true } } },
      { verb: "AddResources", amount: 1, to: "picked", when: { kind: "canPick", pick: { type: "hero", control: "you", trait: "Scout", poolReach: true } } },
      { verb: "WatchReveals", effect: "discard", type: "location", not: true, until: "endOfPhase" },
    ],
  },
];

export const REPLACES: readonly string[] = [];
