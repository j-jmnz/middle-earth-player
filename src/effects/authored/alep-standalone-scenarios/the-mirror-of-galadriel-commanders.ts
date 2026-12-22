import type { Condition, Effect } from "../../../catalog/boundary.ts";

// The Forced lines of the Wave objectives' side B (the Commander enemies of The Mirror of Galadriel, docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel). Each one lasts while its Commander is in play (the card is the enemy, or the title treachery that
// attaches to it). Retreat X: src/rules/families/alep-standalone/mirror/. Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json).
const retreat = (amount: number) => ({ verb: "Retreat" as const, amount });
const WHILE = { until: "whileSourceInPlay" } as const;
const hitPoints = (base: number, each: number) => ({ verb: "ModifyStat" as const, stat: "hitPoints" as const, amount: { players: true as const, times: each, plus: base }, ...WHILE, target: "self" as const });
const RING_READY_ON_HERO: Condition = { kind: "all", conditions: [{ kind: "exhausted", code: "505044", is: false }, { kind: "canPick", pick: { type: "hero", control: "any", hasAttachment: { names: ["The One Ring"] } } }] };
const MY_ACTIVE = { type: "location", control: "you", active: true } as const;
const MY_BIG_CHARACTER = { type: "character", control: "you", minWillpower: 2, state: "ready" } as const;

export const COMMANDER_RECORDS: readonly Effect[] = [
  // 505023 Torsea Stanomir. B:2 After a player optionally engages an enemy, they raise their threat by 3 or retreat 2.
  {
    id: "505023:forced:2",
    cardCode: "505023",
    lines: ["505023:B:2"],
    timing: "forced",
    trigger: "optionallyEngaged",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "threat", instructions: [{ verb: "RaiseThreat", amount: 3 }] }, { id: "retreat", instructions: [retreat(2)] }] }],
  },
  // 505024 Saltod. B:2 After a shadow card with no shadow effect is flipped during an attack, the defending player deals the attacking enemy an additional shadow card or retreats 2.
  {
    id: "505024:forced:1",
    cardCode: "505024",
    lines: ["505024:B:2"],
    timing: "forced",
    trigger: "blankShadowRevealed", subject: { type: "enemy", control: "any" },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "shadow", instructions: [{ verb: "DealShadowTo", target: "subject" }] }, { id: "retreat", instructions: [retreat(2)] }] }],
  },
  // 505026 Tharu. B:2 After a player draws any number of cards, that player retreats 1.
  { id: "505026:forced:1", cardCode: "505026", lines: ["505026:B:2"], timing: "forced", trigger: "cardsDrawn", instructions: [retreat(1)] },
  // 505028 Shelob's Spawn. B:2 After a character takes combat damage from a Creature enemy, its controller retreats 2.
  {
    id: "505028:forced:1",
    cardCode: "505028",
    lines: ["505028:B:2"],
    timing: "forced",
    trigger: "damagedByAttack", subject: { type: "character", control: "any" },
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Creature" } },
    instructions: [retreat(2)],
  },
  // 505032 Chief Turch. B:2 After a player declares an attack against a Dunland enemy, they retreat X: half the cards in their hand, rounded up.
  {
    id: "505032:forced:1",
    cardCode: "505032",
    lines: ["505032:B:2"],
    timing: "forced",
    trigger: "declaredAttacker", subject: { type: "character", control: "any" },
    limit: "oncePerAttack",
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Dunland" } },
    instructions: [{ verb: "Retreat", amount: { hand: true, halved: true } }],
  },
  // 505033 Grípswatch. B:2 After a player declares a hero as a defender against an Orc enemy, they retreat 2 or that enemy gets +2 Attack for that attack.
  {
    id: "505033:forced:1",
    cardCode: "505033",
    lines: ["505033:B:2"],
    timing: "forced",
    trigger: "declaredDefender", subject: { type: "hero", control: "any" },
    condition: { kind: "all", conditions: [{ kind: "matches", card: "subject", pick: { type: "hero", control: "any" } }, { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Orc" } }] },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat", instructions: [retreat(2)] }, { id: "attack", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 2, until: "endOfAttack", target: "other" }] }] }],
  },
  // 505034 Dreaded Gravelord. B:2 After an Undead enemy engages a player, that player exhausts a character with 2 or more Willpower or retreats 2.
  {
    id: "505034:forced:1",
    cardCode: "505034",
    lines: ["505034:B:2"],
    timing: "forced",
    trigger: "engaged",
    condition: { kind: "matches", card: "subject", pick: { type: "enemy", control: "any", trait: "Undead" } },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [{ id: "exhaust", requires: { kind: "canPick", pick: MY_BIG_CHARACTER }, instructions: [{ verb: "Pick", pick: MY_BIG_CHARACTER }, { verb: "Exhaust", target: { kind: "picked" } }] }, { id: "retreat", instructions: [retreat(2)] }],
      },
    ],
  },
  // 505040 Anzu. B:2 After a player raises their threat by any amount, they retreat by the same amount.
  { id: "505040:forced:1", cardCode: "505040", lines: ["505040:B:2"], timing: "forced", trigger: "threatRaised", instructions: [{ verb: "Retreat", amount: { x: true } }] },

  // 505022 Arûk Rhaín. B:2 To declare a character as a defender against an Orc enemy, the defending player must either spend 1 resource or retreat 3. The cost is paid as the defender is declared (the player can always pay it by retreating, so the declaration is never refused).
  {
    id: "505022:forced:1",
    cardCode: "505022",
    lines: ["505022:B:2"],
    timing: "forced",
    trigger: "declaredDefender", subject: { type: "character", control: "any" },
    condition: { kind: "matches", card: "other", pick: { type: "enemy", control: "any", trait: "Orc" } },
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "spend", requires: { kind: "canPick", pick: { type: "hero", control: "you", hasResources: true } }, instructions: [{ verb: "SpendResources", amount: 1, anyPool: true }] }, { id: "retreat", instructions: [retreat(3)] }] }],
  },
  // 505024 Saltod. B:1 X is 3 plus 2 Per Player. Each Orc enemy cannot have more than 3 shadow cards dealt to it.
  { id: "505024:constant:1", cardCode: "505024", lines: ["505024:B:1"], timing: "constant", instructions: [hitPoints(3, 2), { verb: "ModifyStat", stat: "shadowCap3", amount: 1, ...WHILE, holders: { type: "enemy", control: "any", trait: "Orc", staging: true } }] },
  // 505025 Zaca. B:2 Forced: When a player would remove a time token from the quest due to an Orc card effect, that player retreats 2 instead. This ability triggers even while Zaca is in the victory display.
  { id: "505025:constant:2", cardCode: "505025", lines: ["505025:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "retreatForOrcTime", amount: 1, ...WHILE, target: "self" }] },
  { id: "505025:constant:3", cardCode: "505025", lines: ["505025:B:2"], timing: "constant", condition: { kind: "sourceIn", zone: "victory" }, instructions: [{ verb: "ModifyStat", stat: "retreatForOrcTime", amount: 1, until: "whileSourceInVictory", target: "self" }] },
  // 505027 The Southron Champion. B:1 X is 3 plus 2 Per Player. When a player would remove any amount of progress from the main quest due to a Harad enemy's Forced effect, that player retreats by the same amount instead; active even in the victory display.
  { id: "505027:constant:1", cardCode: "505027", lines: ["505027:B:1"], timing: "constant", instructions: [hitPoints(3, 2), { verb: "ModifyStat", stat: "retreatForHaradProgress", amount: 1, ...WHILE, target: "self" }] },
  { id: "505027:constant:2", cardCode: "505027", lines: ["505027:B:1"], timing: "constant", condition: { kind: "sourceIn", zone: "victory" }, instructions: [{ verb: "ModifyStat", stat: "retreatForHaradProgress", amount: 1, until: "whileSourceInVictory", target: "self" }] },
  // 505028 Shelob's Spawn. B:1 X is 3 plus 2 Per Player. Each active location gains the Dark trait.
  { id: "505028:constant:1", cardCode: "505028", lines: ["505028:B:1"], timing: "constant", instructions: [hitPoints(3, 2), { verb: "ModifyStat", stat: "traitDark", amount: 1, ...WHILE, holders: { type: "location", control: "any", active: true, stagingArea: "any" } }] },
  // 505030 Chieftain Shellûn. B:2 While The One Ring is ready and attached to a hero, Orc enemies get -1 Attack.
  { id: "505030:constant:2", cardCode: "505030", lines: ["505030:B:2"], timing: "constant", condition: RING_READY_ON_HERO, instructions: [{ verb: "ModifyStat", stat: "attack", amount: -1, ...WHILE, holders: { type: "enemy", control: "any", trait: "Orc", staging: true } }] },
  // 505037 Demitrik Osmar. B:1 X is 6 plus 4 Per Player. B:2 Archery 1 Per Player.
  { id: "505037:constant:1", cardCode: "505037", lines: ["505037:B:1"], timing: "constant", instructions: [hitPoints(6, 4)] },
  { id: "505037:constant:2", cardCode: "505037", lines: ["505037:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "archeryBonus", amount: { players: true }, ...WHILE, target: "self" }] },
  // 505037 B:3 Forced: After assigning damage from the archery keyword, each player retreats X, X the amount of damage that player assigned to characters they control.
  { id: "505037:forced:1", cardCode: "505037", lines: ["505037:B:3"], timing: "forced", trigger: "archeryAssigned", instructions: [{ verb: "Retreat", amount: { x: true } }] },
  // 505036 B:2 Forced: After a player plays an ally with a printed cost of 2 or less, that player retreats 2.
  { id: "505036:forced:1", cardCode: "505036", lines: ["505036:B:2"], timing: "forced", trigger: "played", subject: { type: "ally", control: "any", maxCost: 2 }, instructions: [{ verb: "Retreat", amount: 2 }] },
  // 505035 B:1 (Raider Commander, a Title attachment on Captain Sahír) Forced: After any amount of resources is placed on an enemy engaged with a player, that player retreats by the same amount.
  { id: "505035:forced:2", cardCode: "505035", lines: ["505035:B:1"], timing: "forced", trigger: "resourcesPlacedOnEnemy", subject: { type: "enemy", control: "any" }, instructions: [{ verb: "Retreat", amount: { x: true } }] },
  // 505031 Salone Wolf-claw. B:1 X is 3 plus 2 Per Player. Each enemy gains "Last Gasp: Retreat 2." (alep.last-gasp): one record for his own (heard as he leaves play) and one for every other enemy while he is in play. With another Last Gasp on the enemy, the two are on two cards, so the first player orders them (rr.forced).
  { id: "505031:constant:1", cardCode: "505031", lines: ["505031:B:1"], timing: "constant", instructions: [hitPoints(3, 2)] },
  { id: "505031:forced:1", cardCode: "505031", lines: ["505031:B:1"], timing: "forced", trigger: "lastGasp", subject: "self", instructions: [retreat(2)] },
  { id: "505031:forced:2", cardCode: "505031", lines: ["505031:B:1"], timing: "forced", trigger: "lastGasp", subject: { type: "enemy", control: "any", other: true }, instructions: [retreat(2)] },
  // 505042 Perp Lewis. B:1 X is 6 plus 4 Per Player. A player cannot optionally engage a Brigand enemy unless they have an active location.
  { id: "505042:constant:1", cardCode: "505042", lines: ["505042:B:1"], timing: "constant", instructions: [hitPoints(6, 4), { verb: "ModifyStat", stat: "needsActiveToEngage", amount: 1, ...WHILE, holders: { type: "enemy", control: "any", trait: "Brigand", staging: true } }] },
  // 505042 B:2, as its erratum prints it (alep.errata.505042): after a player engages a Brigand enemy, they retreat 2 or give their active location +2 Threat until the end of the round.
  {
    id: "505042:forced:1",
    cardCode: "505042",
    lines: ["505042:B:2"],
    timing: "forced",
    trigger: "engaged",
    condition: { kind: "matches", card: "subject", pick: { type: "enemy", control: "any", trait: "Brigand" } },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "retreat", instructions: [retreat(2)] },
          { id: "threat", requires: { kind: "canPick", pick: MY_ACTIVE }, instructions: [{ verb: "Pick", pick: MY_ACTIVE }, { verb: "ModifyStat", stat: "threat", amount: 2, until: "endOfRound", target: "picked" }] },
        ],
      },
    ],
  },
];
