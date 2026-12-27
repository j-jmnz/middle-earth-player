import type { Effect } from "../../../catalog/boundary.ts";

// Records for the CoE player cards whose lines no template reads (data/cards/CoE.json): A Long-extended Party's Children of Eorl, fan-made
// (docs/brief.md, Fan-made content). An id here that a template also produces replaces the generated record; list it in REPLACES.
// The contract The Last Alliance (300085) is in families/sidequests-contracts.ts.

// "After a Trap card you control is attached to an enemy" (Damrod, 144003:A:2): the Trap is the event's card, the enemy its other card.
const TRAP_ATTACHED = { trigger: "attached", subject: { type: "attachment", control: "you", trait: "Trap" } } as const;
const ON_ENEMY = { kind: "matches", card: "other", pick: { type: "enemy", control: "any" } } as const;
// An unattached Trap attachment you control: one waiting in the staging area or in your play area.
const UNATTACHED_TRAP = { type: "attachment", control: "you", trait: "Trap", attached: false } as const;
// "While each hero you control has at least 1 resource in its resource pool" (Rammas Lookout, Rammas Sentry).
const EACH_HERO_HAS_RESOURCES = { kind: "allMatch", of: { type: "hero", control: "you" }, match: { type: "hero", control: "you", hasResources: true } } as const;

export const RECORDS: readonly Effect[] = [
  // 300001 Ingold: the draw comes first; "Then" the payment, only once the draw resolved (rr.then). With no resource in his pool only the threat is left.
  {
    id: "300001:response:1",
    cardCode: "300001",
    lines: ["300001:A:1"],
    timing: "response",
    trigger: "enteredPlay",
    subject: { type: "ally", control: "you", traits: ["Gondor", "Warrior"] },
    limit: "oncePerPhase",
    instructions: [
      { verb: "Draw", amount: 1 },
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "spend", requires: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "matches", card: "self", pick: { type: "hero", control: "any", hasResources: true } }] }, instructions: [{ verb: "SpendResources", amount: 1, target: "self" }] },
          { id: "threat", requires: { kind: "thenResolves" }, instructions: [{ verb: "RaiseThreat", amount: 1, who: "actor" }] },
        ],
      },
    ],
  },
  // 300002 Celador
  { id: "300002:constant:1", cardCode: "300002", lines: ["300002:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "lessStagingThreat", amount: { count: UNATTACHED_TRAP }, until: "whileSourceInPlay", target: "table" }] },
  {
    id: "300002:response:1",
    cardCode: "300002",
    lines: ["300002:A:3"],
    timing: "response",
    ...TRAP_ATTACHED,
    condition: ON_ENEMY,
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "ready", requires: { kind: "matches", card: "self", pick: { type: "hero", control: "any", state: "exhausted" } }, instructions: [{ verb: "Ready" }] },
          { id: "threat", instructions: [{ verb: "LowerThreat", amount: 1, who: "actor" }] },
        ],
      },
    ],
  },
  // 300003 Thengel: any player's ally; its owner searches their own deck and the ally enters play under that owner's control.
  {
    id: "300003:response:1",
    cardCode: "300003",
    lines: ["300003:A:1"],
    timing: "response",
    trigger: "discardedFromPlay",
    subject: { type: "ally", control: "any" },
    limit: "oncePerRound",
    instructions: [
      { verb: "ActAs", who: "subjectOwner" },
      { verb: "Pick", pick: { type: "card", control: "you", from: "deck", top: 5, cardType: "ally", sharesTrait: "subject", intoPlay: true } },
      { verb: "PutIntoPlay", card: "picked", exhausted: true },
      { verb: "ShuffleDeck" },
    ],
  },
  // 300004 Herubrand
  { id: "300004:constant:1", cardCode: "300004", lines: ["300004:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "willpower", amount: { count: { type: "hero", control: "you", restrictedAttachments: 1 } }, until: "whileSourceInPlay" }] },
  { id: "300004:response:1", cardCode: "300004", lines: ["300004:A:2"], timing: "response", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any" }, condition: { kind: "fromStaging" }, instructions: [{ verb: "Draw", amount: 1 }] },
  // 300005 Deeping Bowman: "an enemy" in play, in the staging area too.
  {
    id: "300005:action:1",
    cardCode: "300005",
    lines: ["300005:A:2"],
    timing: "action",
    cost: { kind: "discardSelf" },
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } },
    instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "ModifyStat", stat: "defenseUncounted", amount: 1, until: "endOfPhase", target: "picked" }],
  },
  // 300006 Open the Gates: the ally returns to its owner's hand at the end of the phase if it is still in play.
  {
    id: "300006:action:1",
    cardCode: "300006",
    lines: ["300006:A:1"],
    timing: "action",
    instructions: [
      { verb: "Pick", pick: { type: "card", control: "you", from: "deck", top: 5, cardType: "ally", sharesTrait: "eachHero", intoPlay: true } },
      { verb: "PutIntoPlay", card: "picked", until: "endOfPhase", then: "returnToHand" },
      { verb: "ShuffleDeck" },
    ],
  },
  // 300007 Wealth of Adventure
  { id: "300007:action:1", cardCode: "300007", lines: ["300007:A:1"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "deck", trait: "Skill" } }, { verb: "MovePicked", to: "hand" }, { verb: "ShuffleDeck" }] },
  // 300008 Feast of Plenty: any player's heroes, up to 3; "by the players" counts every player's copies (Tighten Our Belts, 08086:A:1). Its
  // single-hero payment reads as Knight of the White Tower's (12139:A:1), a card the ledger does not hold, so it is not a copy.
  { id: "300008:constant:1", cardCode: "300008", lines: ["300008:A:1"], timing: "constant", instructions: [{ verb: "PayDistinctHeroes", max: 1 }] },
  {
    id: "300008:action:1",
    cardCode: "300008",
    lines: ["300008:A:2"],
    timing: "action",
    condition: { kind: "copiesPlayedThisRound", max: 0 },
    instructions: [{ verb: "Each", pick: { type: "hero", control: "any" }, upTo: 3, instructions: [{ verb: "Ready", target: "picked" }, { verb: "AddResources", amount: 1, to: "picked" }] }],
  },
  // 300009 Deeping Defender: as the attack ends (Wingfoot's "After ~ defends", 17081:A:1).
  {
    id: "300009:response:1",
    cardCode: "300009",
    lines: ["300009:A:2"],
    timing: "response",
    trigger: "defended",
    subject: "self",
    condition: { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any" }, inPlay: true },
    instructions: [{ verb: "ReturnToStaging", target: { kind: "attacker" } }, { verb: "DamageCard", amount: 1, target: "attacker" }],
  },
  // 300010 Morwen Steelsheen: she is a Rohan and Gondor ally herself, so she may be the ally discarded.
  {
    id: "300010:action:1",
    cardCode: "300010",
    lines: ["300010:A:1"],
    timing: "action",
    fromHand: true,
    condition: { kind: "matches", card: "self", pick: { type: "ally", control: "any", intoPlay: true } },
    instructions: [{ verb: "PutIntoPlay" }, { verb: "Pick", pick: { type: "ally", control: "you", traits: ["Rohan", "Gondor"] } }, { verb: "Discard", target: { kind: "picked" } }],
  },
  {
    id: "300010:response:1",
    cardCode: "300010",
    lines: ["300010:A:2"],
    timing: "response",
    trigger: "leftPlay",
    subject: { type: "ally", control: "any", traits: ["Rohan", "Gondor"] },
    cost: { kind: "exhaustSelf" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "heal", requires: { kind: "canPick", pick: { type: "character", control: "any", damaged: true } }, instructions: [{ verb: "Pick", pick: { type: "character", control: "any", damaged: true } }, { verb: "Heal", amount: 2 }] },
          { id: "threat", instructions: [{ verb: "LowerThreat", amount: 1, who: "actor" }] },
        ],
      },
    ],
  },
  // 300011 It Should Be Spared: the Trap goes back to the hand, then it is played from there for no cost (a Trap played into the staging area or a play area again).
  {
    id: "300011:response:1",
    cardCode: "300011",
    lines: ["300011:A:1"],
    timing: "response",
    ...TRAP_ATTACHED,
    cost: { kind: "playEvent" },
    condition: ON_ENEMY,
    instructions: [{ verb: "ReturnToHand", target: "subject" }, { verb: "PlayFrom", pick: { type: "card", control: "you", from: "hand", isSubject: true }, free: true, placed: true }],
  },
  // 300012 Spring the Trap
  {
    id: "300012:response:1",
    cardCode: "300012",
    lines: ["300012:A:1"],
    timing: "response",
    ...TRAP_ATTACHED,
    cost: { kind: "playEvent" },
    condition: { kind: "all", conditions: [ON_ENEMY, { kind: "canPick", pick: { type: "card", control: "you", from: "hand", cardType: "ally", trait: "Ranger", intoPlay: true } }] },
    instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "hand", cardType: "ally", trait: "Ranger", intoPlay: true } }, { verb: "PutIntoPlay", card: "picked" }],
  },
  // 300013 Squire of the Mark
  {
    id: "300013:response:1",
    cardCode: "300013",
    lines: ["300013:A:1"],
    timing: "response",
    trigger: "discardedFromPlay",
    subject: { type: "ally", control: "you", trait: "Rohan" },
    cost: { kind: "addSelfToVictory" },
    condition: { kind: "matches", card: "subject", pick: { type: "ally", control: "any", intoPlay: true } },
    instructions: [{ verb: "PutIntoPlay", card: "subject", exhausted: true }],
  },
  // 300014 Rammas Lookout
  {
    id: "300014:constant:1",
    cardCode: "300014",
    lines: ["300014:A:2"],
    timing: "constant",
    condition: EACH_HERO_HAS_RESOURCES,
    instructions: [{ verb: "ModifyStat", stat: "willpower", amount: 1, until: "whileSourceInPlay" }, { verb: "ModifyStat", stat: "noExhaustQuest", amount: 1, until: "whileSourceInPlay" }],
  },
  // 300015 Théodwyn: "a Noble hero" is any player's.
  {
    id: "300015:response:1",
    cardCode: "300015",
    lines: ["300015:A:1"],
    timing: "response",
    trigger: "enteredPlay",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "draw", instructions: [{ verb: "Draw", amount: 1 }] },
          { id: "resource", requires: { kind: "canPick", pick: { type: "hero", control: "any", trait: "Noble", poolReach: true } }, instructions: [{ verb: "Pick", pick: { type: "hero", control: "any", trait: "Noble", poolReach: true } }, { verb: "AddResources", amount: 1, to: "picked" }] },
        ],
      },
    ],
  },
  // 300016 Light-footed Steed: "Then" holds the Attack to the ready that resolved (rr.then).
  {
    id: "300016:response:1",
    cardCode: "300016",
    lines: ["300016:A:2"],
    timing: "response",
    trigger: "leftPlay",
    subject: { type: "character", control: "you" },
    cost: { kind: "exhaustSelf" },
    condition: { kind: "matches", card: "host", pick: { type: "hero", control: "any", state: "exhausted" } },
    instructions: [
      { verb: "Ready", target: "host" },
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfRound", target: "host", when: { kind: "all", conditions: [{ kind: "thenResolves" }, { kind: "matches", card: "subject", pick: { type: "character", control: "any", unique: true } }] } },
    ],
  },
  // 300017 Rammas Sentry: the Response it gains, only while each of its controller's heroes has a resource.
  {
    id: "300017:response:1",
    cardCode: "300017",
    lines: ["300017:A:2"],
    timing: "response",
    trigger: "damageDealt",
    subject: { type: "character", control: "any", trait: "Gondor" },
    limit: "oncePerPhase",
    condition: EACH_HERO_HAS_RESOURCES,
    instructions: [{ verb: "CancelDamage", amount: 1 }],
  },
  // 300018 Live Bait
  { id: "300018:constant:1", cardCode: "300018", lines: ["300018:A:1"], timing: "constant", instructions: [{ verb: "PlayOnlyIf", condition: { kind: "canPick", pick: UNATTACHED_TRAP } }] },
  {
    id: "300018:action:1",
    cardCode: "300018",
    lines: ["300018:A:2"],
    timing: "action",
    // The unattached Trap it needs is its play restriction (300018:A:1); the attach is "Then" (rr.then), so its Pick does not decide the play.
    condition: { kind: "canPick", pick: { type: "enemy", control: "any", staging: true, nonUnique: true } },
    instructions: [
      { verb: "Pick", pick: { type: "enemy", control: "any", staging: true, nonUnique: true } },
      { verb: "ModifyStat", stat: "blankText", amount: 1, until: "endOfRound", target: "picked" },
      { verb: "Pick", pick: UNATTACHED_TRAP, when: { kind: "thenResolves" } },
      { verb: "AttachSourceTo", card: "previous", attachment: "picked" },
    ],
  },
  // 300019 Worthy of Remembrance: the discarded ally is the card picked before the enemy.
  {
    id: "300019:action:1",
    cardCode: "300019",
    lines: ["300019:A:1"],
    timing: "action",
    // The ally is discarded "to choose an enemy": with no enemy in play nothing can be chosen (as Deeping Bowman, 300005:action:1).
    condition: { kind: "all", conditions: [{ kind: "phase", is: "Combat" }, { kind: "canPick", pick: { type: "ally", control: "you", trait: "Rohan" } }, { kind: "canPick", pick: { type: "enemy", control: "any", staging: true } }] },
    instructions: [
      { verb: "Pick", pick: { type: "ally", control: "you", trait: "Rohan" } },
      { verb: "Discard", target: { kind: "picked" } },
      { verb: "Pick", pick: { type: "enemy", control: "any", staging: true } },
      { verb: "DamageCard", amount: 2, when: { kind: "not", condition: { kind: "matches", card: "previous", pick: { type: "ally", control: "any", unique: true } } } },
      { verb: "DamageCard", amount: 4, when: { kind: "matches", card: "previous", pick: { type: "ally", control: "any", unique: true } } },
    ],
  },
  // 300020 Need Brooks No Delay: a non-unique card of printed cost 2 or less, or a unique one of 3 or less, from the top 10. The card is set
  // aside, the deck shuffled, then the card played for no cost (PlayFrom `shuffleFirst`), so what the card does reads the shuffled deck.
  { id: "300020:constant:1", cardCode: "300020", lines: ["300020:A:1"], timing: "constant", instructions: [{ verb: "ReduceCost", amount: { count: { type: "hero", control: "you", trait: "Rohan" } } }] },
  {
    id: "300020:action:1",
    cardCode: "300020",
    lines: ["300020:A:2"],
    timing: "action",
    condition: { kind: "phase", is: "Planning" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "nonUnique", requires: { kind: "canPick", pick: { type: "card", control: "you", from: "deck", top: 10, nonUnique: true, maxCost: 2 } }, instructions: [{ verb: "PlayFrom", pick: { type: "card", control: "you", from: "deck", top: 10, nonUnique: true, maxCost: 2 }, free: true, shuffleFirst: true }] },
          { id: "unique", requires: { kind: "canPick", pick: { type: "card", control: "you", from: "deck", top: 10, unique: true, maxCost: 3 } }, instructions: [{ verb: "PlayFrom", pick: { type: "card", control: "you", from: "deck", top: 10, unique: true, maxCost: 3 }, free: true, shuffleFirst: true }] },
        ],
      },
    ],
  },
];

export const REPLACES: readonly string[] = [];
