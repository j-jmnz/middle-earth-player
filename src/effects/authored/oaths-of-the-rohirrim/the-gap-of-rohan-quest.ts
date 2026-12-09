import type { Effect, Instruction } from "../../../catalog/boundary.ts";

import { GALMOD, ESCORT, STAGE_1, STAGE_2, STAGE_3, STAGE_4, EACH_PLAYER, NOT_FIRST, PHASE, GALMOD_GUARDED, GALMOD_FREE, GALMOD_OBJECTIVE, ESCORT_ENEMY, ESCORT_STAGED, FROSTBITE } from "./the-gap-of-rohan-kit.ts";

// The quest cards of The Gap of Rohan (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Quest stages): Giving Chase, A Dangerous Pursuit, Biting Winds and Recapture the Traitor. Frostbite X (alep.frostbite) is a Forced effect of each
// stage at the beginning of the round (eorl/gap/frostbite.ts); each stage but the first adds a time counter to Gálmód as it is revealed (eorl/gap/time-gal.ts). Rules: alep.frostbite, alep.setup-the-gap-of-rohan, mec108.time-x, rr.guarded, rr.quest-advancement, rr.winning-the-game (data/rules/entries.json).
const ADD_TIME: Instruction = { verb: "AddTimeCounters", code: GALMOD, amount: 1 };
// "Frostbite X" is the keyword line of side B: one Forced effect at the beginning of the round (the resource phase), before the other Forced effects of that moment (forcedFirst).
const frostbite = (code: string): Effect => ({ id: `${code}:forced:1`, cardCode: code, lines: [`${code}:B:1`], timing: "forced", trigger: "beginningOfPhase", condition: PHASE("Resource"), forcedFirst: true, instructions: [FROSTBITE] });

export const STAGES: readonly Effect[] = [
  // 303097 Giving Chase. Setup: the Escort is set aside and Gálmód and 1 Per Player copies of Snowbank are added to the staging area (the scenario's piles place them); Gálmód holds the 7 time counters of his keyword from the Setup (he is never revealed).
  // B:2: no player card effect readies a character (the refresh phase's own readying still works).
  { id: `${STAGE_1}:setup:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:A:1`], timing: "setup", instructions: [{ verb: "AddTimeCounters", code: GALMOD }] },
  frostbite(STAGE_1),
  { id: `${STAGE_1}:constant:1`, cardCode: STAGE_1, lines: [`${STAGE_1}:B:2`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotReadyByPlayerCard", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any" } }] },

  // 303098 A Dangerous Pursuit. A:1 When Revealed: Gálmód gets a time counter; the discard pile is shuffled into the deck; cards are discarded until 1 Per Player enemies are discarded, each added to the staging area (not revealed).
  // B:2 Forced: at the beginning of the quest phase each exhausted character, any player's, takes 1 damage.
  {
    id: `${STAGE_2}:whenRevealed:1`,
    cardCode: STAGE_2,
    lines: [`${STAGE_2}:A:1`],
    timing: "whenRevealed",
    instructions: [ADD_TIME, { verb: "ShuffleEncounterDiscard" }, { verb: "DiscardUntilEnemies", perPlayer: 1, to: "staging" }],
  },
  frostbite(STAGE_2),
  { id: `${STAGE_2}:forced:2`, cardCode: STAGE_2, lines: [`${STAGE_2}:B:2`], timing: "forced", trigger: "beginningOfPhase", condition: PHASE("Quest"), instructions: [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any", state: "exhausted" } }] },

  // 303099 Biting Winds. A:1 When Revealed: Gálmód gets a time counter; the first player searches the encounter deck, discard pile and victory display for a copy of Unnatural Cold and attaches it to the main quest; the deck is shuffled; each other player reveals an encounter card.
  // B:2: the printed text box of each damaged character is blank (keywords and Traits too: only the Traits are excepted). B:3: Unnatural Cold is immune to player card effects and gains surge.
  {
    id: `${STAGE_3}:whenRevealed:1`,
    cardCode: STAGE_3,
    lines: [`${STAGE_3}:A:1`],
    timing: "whenRevealed",
    instructions: [ADD_TIME, { verb: "AttachFoundToQuest", title: "Unnatural Cold" }, { verb: "ShuffleEncounterDeck" }, EACH_PLAYER([{ verb: "RevealEncounter", when: NOT_FIRST }])],
  },
  frostbite(STAGE_3),
  { id: `${STAGE_3}:constant:1`, cardCode: STAGE_3, lines: [`${STAGE_3}:B:2`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "blankText", amount: 1, until: "whileSourceInPlay", holders: { type: "character", control: "any", damaged: true } }] },
  {
    id: `${STAGE_3}:constant:2`,
    cardCode: STAGE_3,
    lines: [`${STAGE_3}:B:3`],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: { type: "card", control: "any", allInPlay: true, names: ["Unnatural Cold"] } },
      { verb: "ModifyStat", stat: "gainsSurge", amount: 1, until: "whileSourceInPlay", holders: { type: "card", control: "any", allInPlay: true, names: ["Unnatural Cold"] } },
    ],
  },

  // 303100 Recapture the Traitor. A:1 When Revealed: Gálmód gets a time counter; the first player adds the Escort to the staging area and attaches Gálmód to it as a guarded objective; each other player searches the encounter deck, discard pile and victory display for a copy
  // of Snowbank and adds it to the staging area (a copy an earlier search took is gone from the places searched); the deck is shuffled. B:2: the Escort takes no damage until this stage holds 6 progress. B:3: the stage is not defeated while Gálmód is guarded; when he is free of encounters he is
  // captured and the players win (the Escort's destruction frees him).
  {
    id: `${STAGE_4}:whenRevealed:1`,
    cardCode: STAGE_4,
    lines: [`${STAGE_4}:A:1`],
    timing: "whenRevealed",
    instructions: [
      ADD_TIME,
      { verb: "AddSetAsideToStaging", code: ESCORT },
      { verb: "Pick", pick: ESCORT_STAGED },
      { verb: "Pick", pick: GALMOD_OBJECTIVE },
      { verb: "AttachGuard", guard: "previous", to: "picked" },
      EACH_PLAYER([{ verb: "SearchMove", type: "location", title: "Snowbank", to: "staging", victory: true, when: NOT_FIRST }]),
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  frostbite(STAGE_4),
  { id: `${STAGE_4}:constant:1`, cardCode: STAGE_4, lines: [`${STAGE_4}:B:2`], timing: "constant", condition: { kind: "not", condition: { kind: "stageProgress", min: 6 } }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: ESCORT_ENEMY }] },
  { id: `${STAGE_4}:constant:2`, cardCode: STAGE_4, lines: [`${STAGE_4}:B:3`], timing: "constant", condition: { kind: "count", pick: GALMOD_GUARDED, min: 1 }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: `${STAGE_4}:triggered:1`, cardCode: STAGE_4, lines: [`${STAGE_4}:B:3`], timing: "triggered", trigger: "enemyDestroyed", subject: ESCORT_ENEMY, condition: { kind: "count", pick: GALMOD_FREE, min: 1 }, instructions: [{ verb: "WinGame" }] },
];
