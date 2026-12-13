import type { Effect } from "../../../catalog/boundary.ts";
import { ALWAYS, DALE, EREBOR, MY_CHARACTER, siegeIs } from "./the-siege-of-erebor-shared.ts";

// The six treacheries of The Siege of Erebor (502028 to 502033). Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings). Doomed 1 of Fight or Flight is a keyword and needs no record.
export const TREACHERY_RECORDS: readonly Effect[] = [
  // 502028 Flanked!. A:1 When Revealed: cards are discarded from the encounter deck until an enemy is discarded; the first player adds it, not revealed, to Erebor's or Dale's staging area. A:2 Shadow: after this attack the attacking enemy moves west or makes an additional attack against you.
  {
    id: "502028:whenRevealed:1",
    cardCode: "502028",
    lines: ["502028:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "DiscardUntil", type: "enemy" },
      { verb: "Choose", who: "firstPlayer", options: [{ id: "erebor", instructions: [{ verb: "AddToStage", card: "picked", quest: { code: EREBOR } }] }, { id: "dale", requires: siegeIs("stageInPlay", { code: DALE }), instructions: [{ verb: "AddToStage", card: "picked", quest: { code: DALE } }] }] },
    ],
  },
  {
    id: "502028:shadow:1",
    cardCode: "502028",
    lines: ["502028:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "Choose", who: "actor", options: [{ id: "west", requires: siegeIs("westOfHere", { card: "attacker" }), instructions: [{ verb: "MoveWestOrEast", direction: "west", card: "attacker" }] }, { id: "attack", instructions: [{ verb: "ImmediateAttack", afterThis: true }] }] }] }],
  },

  // 502029 The North Burns. A:1 When Revealed: 3 damage among the main quests, as evenly as possible, at least 1 on the eastmost; it cannot be canceled. A:2 Shadow: 1 damage on the main quest; it cannot be canceled.
  { id: "502029:whenRevealed:1", cardCode: "502029", lines: ["502029:A:1"], timing: "whenRevealed", uncancelable: ALWAYS, instructions: [{ verb: "SpreadMainQuestDamage", amount: 3, eastmostAtLeast: 1 }] },
  { id: "502029:shadow:1", cardCode: "502029", lines: ["502029:A:2"], timing: "shadow", uncancelable: ALWAYS, instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] },

  // 502030 Driven by the Eye. A:1 When Revealed: cards are discarded until an enemy is discarded; it is revealed; then from the westmost stage the enemy of each staging area with the lowest engagement cost moves west. A:2 Shadow: with no enemy in the eastmost staging area, reveal an encounter card.
  { id: "502030:whenRevealed:1", cardCode: "502030", lines: ["502030:A:1"], timing: "whenRevealed", instructions: [{ verb: "DiscardUntil", type: "enemy" }, { verb: "RevealCard", card: "picked" }, { verb: "MoveLowestWest", when: { kind: "thenResolves" } }] },
  { id: "502030:shadow:1", cardCode: "502030", lines: ["502030:A:2"], timing: "shadow", instructions: [{ verb: "RevealEncounter", who: "firstPlayer", when: siegeIs("noEnemiesEastmost") }] },

  // 502031 Fight or Flight (Doomed 1). A:2 When Revealed: each player in the game chooses: 1 damage on each exhausted character they control, or 1 damage on their stage's main quest.
  {
    id: "502031:whenRevealed:1",
    cardCode: "502031",
    lines: ["502031:A:2"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "exhausted", instructions: [{ verb: "Each", pick: { ...MY_CHARACTER, state: "exhausted" }, instructions: [{ verb: "DamageCard", amount: 1, target: "picked" }] }] },
              { id: "quest", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "actor" }] },
            ],
          },
        ],
      },
    ],
  },

  // 502032 Focused Onslaught. A:1 attached to a quest it counts as a Condition attachment with the text: Forced at the end of the round, 1 damage on the attached quest. A:2 When Revealed: it attaches to the eastmost main quest without a copy of it attached. A:3 Shadow: its When Revealed effect resolves.
  { id: "502032:forced:1", cardCode: "502032", lines: ["502032:A:1"], timing: "forced", trigger: "endOfRound", condition: { kind: "sourceIn", zone: "attached" }, instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "this" }] },
  { id: "502032:whenRevealed:1", cardCode: "502032", lines: ["502032:A:2"], timing: "whenRevealed", instructions: [{ verb: "AttachToMainQuest", quest: "eastmost", withoutCopy: true }] },
  { id: "502032:shadow:1", cardCode: "502032", lines: ["502032:A:3"], timing: "shadow", instructions: [{ verb: "ResolveWhenRevealed", card: "self" }] },

  // 502033 News from the South. A:1 When Revealed: with Erebor the only main quest in play, all enemies in play get -2 Attack and -2 Defense until the end of the round; otherwise it gains doomed 2 and surge.
  {
    id: "502033:whenRevealed:1",
    cardCode: "502033",
    lines: ["502033:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ModifyStat", stat: "attack", amount: 2, subtract: true, until: "endOfRound", target: "enemies", when: siegeIs("onlyErebor") },
      { verb: "ModifyStat", stat: "defense", amount: 2, subtract: true, until: "endOfRound", target: "enemies", when: siegeIs("onlyErebor") },
      { verb: "Doomed", amount: 2, when: { kind: "not", condition: siegeIs("onlyErebor") } },
      { verb: "GainSurge", when: { kind: "not", condition: siegeIs("onlyErebor") } },
    ],
  },
];
