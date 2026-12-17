import type { Effect } from "../../../catalog/boundary.ts";
import { MY_HERO, siegeIs } from "./the-siege-of-erebor-shared.ts";

// The four objectives of The Siege of Erebor (502006 to 502009). Hold the North and Eastern Assault lie in their own area, outside the stages (zone modeCard), where they hear the whole table. The three lines of Eastern Assault about the staging step and the
// abandon check are read by the engine from the card (siege/choose.ts, siege/hooks.ts); the record of each says so and holds the effect that is not the engine's. Readings: docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (Readings).
// The end-of-round Forced effects of the other cards resolve before Hold the North's (`afterForcedOn`).
// "Then" (rr.then): the damage of each stage must be dealt in full (a quest that should take damage and cannot leaves it short) before the 2 damage and the token.
const THEN = { kind: "thenResolves" } as const;
const END_OF_ROUND_FORCED = ["502010", "502011", "502013", "502019", "502020", "502032"];

export const OBJECTIVE_RECORDS: readonly Effect[] = [
  // 502006 Hold the North. A:1 Forced at the end of the round, after the other end-of-round effects: each stage's main quest, west to east, takes damage equal to the enemies in its staging area; then the eastmost takes 2 and 1 progress token goes here.
  // A:2 with at least 8 progress tokens here and fewer enemies in play than stages the players win (the settle sweep tells it: `holdTheNorthHeld`).
  {
    id: "502006:forced:1",
    cardCode: "502006",
    lines: ["502006:A:1"],
    timing: "forced",
    trigger: "endOfRound",
    afterForcedOn: END_OF_ROUND_FORCED,
    instructions: [{ verb: "DamageByEnemies" }, { verb: "DamageMainQuest", amount: 2, quest: "eastmost", when: THEN }, { verb: "PlaceProgressOn", amount: 1, target: "self", when: THEN }],
  },
  { id: "502006:triggered:1", cardCode: "502006", lines: ["502006:A:2"], timing: "triggered", trigger: "holdTheNorthHeld", instructions: [{ verb: "WinGame" }] },

  // 502007 Eastern Assault. A:1 and B:1 Instead of each stage revealing, the first player reveals 1+1 Per Player cards (the engine: siege/choose.ts, siegeRevealSeats). A:2 and B:2 a main quest with at least 8+1 (Easy 10+1) Per Player damage is abandoned.
  // A:3 after a player card effect cancels an encounter card effect (When Revealed or Shadow: alep.errata.502007) 1 damage goes on the eastmost main quest. The Easy side has no such line.
  { id: "502007:constant:1", cardCode: "502007", lines: ["502007:A:1"], timing: "constant", instructions: [] },
  { id: "502007:constant:2", cardCode: "502007", lines: ["502007:B:1"], timing: "constant", instructions: [] },
  { id: "502007:triggered:1", cardCode: "502007", lines: ["502007:A:2"], timing: "triggered", trigger: "mainQuestDamaged", condition: { kind: "siege", is: "damageAtLeast", base: 8, perPlayer: 1 }, instructions: [{ verb: "AbandonMainQuest", quest: "subject" }] },
  { id: "502007:triggered:2", cardCode: "502007", lines: ["502007:B:2"], timing: "triggered", trigger: "mainQuestDamaged", condition: { kind: "siege", is: "damageAtLeast", base: 10, perPlayer: 1 }, instructions: [{ verb: "AbandonMainQuest", quest: "subject" }] },
  { id: "502007:forced:1", cardCode: "502007", lines: ["502007:A:3"], timing: "forced", trigger: "whenRevealedCanceled", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "eastmost" }] },
  { id: "502007:forced:2", cardCode: "502007", lines: ["502007:A:3"], timing: "forced", trigger: "shadowCanceled", instructions: [{ verb: "DamageMainQuest", amount: 1, quest: "eastmost" }] },

  // 502008 Iron Hills Reinforcements. A:1 readies at the beginning of the refresh phase. A:2 Action: exhaust it to choose 1: 2 progress on a location at this stage (staging area or active), heal 1 damage from the main quest, or move it east or west. Any player at any stage may trigger it.
  { id: "502008:forced:1", cardCode: "502008", lines: ["502008:A:1"], timing: "forced", trigger: "beginningOfPhase", condition: { kind: "phase", is: "Refresh" }, instructions: [{ verb: "Ready", target: "self" }] },
  {
    id: "502008:action:1",
    cardCode: "502008",
    lines: ["502008:A:2"],
    timing: "action",
    anyPlayer: true,
    cost: { kind: "exhaustSelf" },
    instructions: [
      {
        verb: "Choose",
        who: "actor",
        options: [
          { id: "progress", requires: { kind: "canPick", pick: { type: "location", control: "any", atSourceStage: true } }, instructions: [{ verb: "Pick", pick: { type: "location", control: "any", atSourceStage: true } }, { verb: "PlaceProgressOn", amount: 2, target: "picked" }] },
          { id: "heal", requires: siegeIs("damagedHere"), instructions: [{ verb: "HealMainQuest", amount: 1, quest: "this" }] },
          { id: "east", requires: siegeIs("eastOfHere"), instructions: [{ verb: "MoveWestOrEast", direction: "east" }] },
          { id: "west", requires: siegeIs("westOfHere"), instructions: [{ verb: "MoveWestOrEast", direction: "west" }] },
        ],
      },
    ],
  },

  // 502009 Gate of Erebor. A:1 after an enemy enters this stage's staging area it takes 1 damage. A:2 when X damage would be dealt to Erebor, X damage goes on 1 hero instead (a player at this stage may trigger it): the damage the main quest took comes off it again and a hero takes it.
  { id: "502009:response:1", cardCode: "502009", lines: ["502009:A:1"], timing: "response", trigger: "addedToStaging", subject: { type: "enemy", control: "any" }, condition: siegeIs("subjectHere"), instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }] },
  {
    id: "502009:response:2",
    cardCode: "502009",
    lines: ["502009:A:2"],
    timing: "response",
    trigger: "damaged",
    anyPlayer: true,
    condition: { kind: "all", conditions: [siegeIs("damageToHere"), siegeIs("actorHere")] },
    instructions: [{ verb: "HealMainQuest", amount: { dealt: true }, quest: "this" }, { verb: "Pick", pick: MY_HERO }, { verb: "DamageCard", amount: { dealt: true }, target: "picked" }],
  },
];

