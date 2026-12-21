import type { Effect } from "../../../catalog/boundary.ts";

// The Scenario and Villain objectives' side B, The One Ring's Corrupted side, Sauron and the Gondor encounter cards of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
// Rules: alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-formidable, alep.the-mirror-of-galadriel-deserter, alep.faq-the-mirror-of-galadriel-deserter-traits (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const RING = "505044";
// A pick of an active location reads the active location of the player (alep.the-mirror-of-galadriel-active-location), so "you have an active location" is one the player can pick.
const ACTIVE = { kind: "canPick", pick: { type: "location", control: "you", active: true } } as const;
const ANY_CHARACTER = { type: "character", control: "any" } as const;
const FORMIDABLE = (["immuneToPlayerCards", "engagedWithAll", "cannotBeEngaged", "attackableByAny", "cannotLeaveStaging", "shadowsImmune"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, ...WHILE, target: "host" as const }));

export const GONDOR_RECORDS: readonly Effect[] = [
  // 505020 The Ring Comes to Gondor. B:1 Each character gains the Gondor trait and each character with the printed Gondor trait gets +1 hit point. B:2 Forced: After a Minas Tirith location is explored, place X Threat tokens here, X its printed Threat.
  {
    id: "505020:constant:1",
    cardCode: "505020",
    lines: ["505020:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "traitGondor", amount: 1, ...WHILE, holders: ANY_CHARACTER },
      { verb: "ModifyStat", stat: "hitPoints", amount: 1, ...WHILE, holders: { ...ANY_CHARACTER, printedTrait: "Gondor" } },
    ],
  },
  {
    id: "505020:forced:1",
    cardCode: "505020",
    lines: ["505020:B:2"],
    timing: "forced",
    trigger: "locationExplored",
    condition: { kind: "matches", card: "subject", pick: { type: "location", control: "any", trait: "Minas Tirith" } },
    instructions: [{ verb: "PlaceAttributeToken", stat: "threat", amount: { stat: "threat", of: "subject", printed: true } }],
  },
  // 505043 The Dark Lord Beckons. B:1 Forced: After The One Ring exhausts, add 1 Threat token to this card.
  { id: "505043:forced:1", cardCode: "505043", lines: ["505043:B:1"], timing: "forced", trigger: "exhausted", subject: { type: "objective", control: "any", names: ["The One Ring"] }, condition: { kind: "matches", card: "subject", pick: { type: "objective", control: "any", names: ["The One Ring"] } }, instructions: [{ verb: "PlaceAttributeToken", stat: "threat" }] },
  // 505044 The One Ring, Corrupted side. B:1 Attached enemy gains formidable: immune to player card effects, cannot leave the staging area unless destroyed, considered engaged with each player, its shadow cards immune to player card effects.
  { id: "505044:constant:1", cardCode: RING, lines: ["505044:B:1"], timing: "constant", instructions: FORMIDABLE },
  // 505057 Sauron. A:1 X is 10 plus 6 Per Player. Ring attachments cannot exhaust. Characters with 0 or 1 printed Willpower gain deserter (they lose their Traits).
  {
    id: "505057:constant:1",
    cardCode: "505057",
    lines: ["505057:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: 6, plus: 10 }, ...WHILE, target: "self" },
      { verb: "ModifyStat", stat: "cannotExhaust", amount: 1, ...WHILE, holders: { type: "attachment", control: "any", trait: "Ring" } },
      // The One Ring is an objective that attaches, so the filter above does not name it.
      { verb: "ModifyStat", stat: "cannotExhaust", amount: 1, ...WHILE, holders: { type: "objective", control: "any", names: ["The One Ring"] } },
      { verb: "ModifyStat", stat: "blanksTraits", amount: 1, ...WHILE, holders: { ...ANY_CHARACTER, printedMaxWillpower: 1 } },
    ],
  },
  // 505057 A:3 When Sauron is destroyed, the players win the game.
  { id: "505057:forced:1", cardCode: "505057", lines: ["505057:A:3"], timing: "forced", trigger: "enemyDestroyed", subject: "self", instructions: [{ verb: "WinGame" }] },

  // 505047 Old Guesthouse. A:2 Shadow: Retreat 2.
  { id: "505047:shadow:1", cardCode: "505047", lines: ["505047:A:2"], timing: "shadow", instructions: [{ verb: "Retreat", amount: 2 }] },
  // 505049 Barracks. A:2 Shadow: Discard an attachment you control.
  { id: "505049:shadow:1", cardCode: "505049", lines: ["505049:A:2"], timing: "shadow", instructions: [{ verb: "Pick", pick: { type: "attachment", control: "you" } }, { verb: "DiscardPicked" }] },
  // 505053 Clouds Over Pelennor. A:3 Shadow: Attacking enemy gets +1 Attack (+3 instead if you do not have an active location).
  {
    id: "505053:shadow:1",
    cardCode: "505053",
    lines: ["505053:A:3"],
    timing: "shadow",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker", when: ACTIVE },
      { verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker", when: { kind: "not", condition: ACTIVE } },
    ],
  },
];
