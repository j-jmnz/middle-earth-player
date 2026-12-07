import type { Effect } from "../../../catalog/boundary.ts";

import { THRUK, STAGE_1, STAGE_2, STAGE_3, EACH_PLAYER, CAN_PICK, PHASE, NOT_FIRST, PICKED_OUT_OF_PLAY, MOUNTS_HELD, ANY_ENEMY, FLINTHOOF, BRIGHTMANE, THRUK_STAGED, FELAROF_STAGED, ORC_HOST, takeEnemy } from "./the-horse-lords-ire-kit.ts";

// Rules: wor.guarded-x, rr.quest-advancement, rr.first-player (data/rules/entries.json).
// The quest cards. Stage 1 (300091): Setup: Stolen Steeds, Flinthoof and Brightmane lie in the staging area and Thruk, Felaróf and the 8 Orc-host enemies are set aside (the scenario's piles); the deck is shuffled, Flinthoof and Brightmane
// are guarded (an enemy and a location are discarded until found, and added to the staging area), then each other player discards until a location or enemy is discarded and adds it to the staging area.
// B:1 (stages 1 and 2): the stage cannot be defeated unless the players control 2 (3) Mounts (rr.quest-advancement: the progress stays on the stage).
export const STAGES: readonly Effect[] = [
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
        { verb: "Choose", who: "actor", options: ORC_HOST.map((code) => takeEnemy(code)) as never },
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
  { id: "300093:forced:1", cardCode: STAGE_3, lines: ["300093:B:2"], timing: "forced", trigger: "attacks", subject: ANY_ENEMY, instructions: [{ verb: "DealShadowTo", target: "subject", inPlay: true }] },
  {
    id: "300093:constant:2",
    cardCode: STAGE_3,
    lines: ["300093:B:3"],
    timing: "constant",
    condition: CAN_PICK({ type: "enemy", control: "any", staging: true, guardsTrait: "Mount" }),
    instructions: [{ verb: "LoseGame", reason: "A Mount objective is attached to an enemy" }],
  },
  { id: "300093:constant:3", cardCode: STAGE_3, lines: ["300093:B:3"], timing: "constant", condition: { kind: "enemyInPlay", is: false }, instructions: [{ verb: "WinGame" }] },
];
