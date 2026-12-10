import type { Effect, Instruction } from "../../../catalog/boundary.ts";

import { CAPTURE_EACH, EACH_PLAYER, ENEMIES_IN_PLAY, FIRST_PLAYER, MORE_WILD, MORGAHK_ENEMY, NONE_HERE, OTHERS_FROM_DISCARD, ORC_BATTALION, SHORES_OF_ANDUIN, MORGAHK, STAGE_1, STAGE_2, STAGE_3, TABLE_FLAG } from "./fire-on-the-eastemnet-kit.ts";

// Rules: alep.steeds, alep.wild-steeds, rr.setup, rr.forced, rr.first-player, rr.in-player-order, rr.search, rr.quest-advancement, rr.winning-the-game, faq.progress-without-advancing (data/rules/entries.json).
// The three quest cards of Fire on the Eastemnet (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Setup and the quest cards). The piles place the set-aside cards (Shores of Anduin, Orc Battalion, Morgahk), Wild Steeds, Captured Steeds and the first Pasture and Stables.
const AS_STAGE_1: Instruction[] = [
  // 302068:A:1 Setup: 1 plus 3 Per Player steeds on Wild Steeds; each player searches the encounter deck for a different enemy and adds it to the staging area (not revealed); the deck is shuffled.
  { verb: "MoveSteeds", from: "bank", to: "wild", amount: { players: true, times: 3, plus: 1 } },
  EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "staging", deckOnly: true, different: true, remember: true }, { verb: "AnnounceAddedToStaging" }]),
  { verb: "ShuffleEncounterDeck" },
];
const PER_PLAYER = { players: true, times: 1 } as const;

export const QUEST_RECORDS: readonly Effect[] = [
  { id: "302068:setup:1", cardCode: STAGE_1, lines: ["302068:A:1"], timing: "setup", instructions: AS_STAGE_1 },
  // 302068:B:2 at the end of the round 1 Per Player steeds move from this stage to Captured Steeds; with none left here the stage advances (by its own text: it is not defeated, so nothing goes to Wild Steeds).
  { id: "302068:forced:1", cardCode: STAGE_1, lines: ["302068:B:2"], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "MoveSteeds", from: "self", to: "captured", amount: PER_PLAYER }, { verb: "AdvanceStage", when: NONE_HERE }] },

  // 302069 Relentless Forces. A:1 When Revealed: the discard pile is shuffled into the deck; the first player adds Orc Battalion; each other player discards until an enemy is discarded and adds it to the staging area. B:2 at the end of the round with enemies in play, 1 Per Player steeds move from this stage to Captured Steeds.
  // B:3 the stage cannot be defeated while Orc Battalion is in play (progress goes on past its quest points, faq.progress-without-advancing).
  {
    id: "302069:whenRevealed:1",
    cardCode: STAGE_2,
    lines: ["302069:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ShuffleEncounterDiscard" }, EACH_PLAYER([{ verb: "AddSetAsideToStaging", code: ORC_BATTALION, when: FIRST_PLAYER }, ...OTHERS_FROM_DISCARD])],
  },
  { id: "302069:forced:1", cardCode: STAGE_2, lines: ["302069:B:2"], timing: "forced", trigger: "endOfRound", condition: { kind: "count", pick: ENEMIES_IN_PLAY, min: 1 }, instructions: [{ verb: "MoveSteeds", from: "self", to: "captured", amount: PER_PLAYER }] },
  { id: "302069:constant:1", cardCode: STAGE_2, lines: ["302069:B:3"], timing: "constant", condition: { kind: "count", pick: { type: "enemy", control: "any", staging: true, names: ["Orc Battalion"] }, min: 1 }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 302070 To the River! A:1 When Revealed: as 302069:A:1, with Shores of Anduin and Morgahk added by the first player. B:1 Morgahk cannot leave the staging area unless there are at least 15 progress tokens here (defeat in the staging area is the one exit that stays open, `leavesStagingWhenDefeated`, as for Thaurdir in The Battle of Carn Dûm: a lethal wound that could not leave play would be destroyed again at every settle). B:2 at the end of the round each engaged enemy returns to the staging area;
  // with more steeds on Wild Steeds than on Captured Steeds each enemy in the staging area captures its steeds. B:3 the stage cannot be defeated while Morgahk is in play; after he is destroyed the verdict (eorl/steeds-verdict.ts) reads the steeds once the Responses have been used.
  {
    id: "302070:whenRevealed:1",
    cardCode: STAGE_3,
    lines: ["302070:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ShuffleEncounterDiscard" },
      EACH_PLAYER([{ verb: "AddSetAsideToStaging", code: SHORES_OF_ANDUIN, when: FIRST_PLAYER }, { verb: "AddSetAsideToStaging", code: MORGAHK, when: FIRST_PLAYER }, ...OTHERS_FROM_DISCARD]),
    ],
  },
  { id: "302070:constant:1", cardCode: STAGE_3, lines: ["302070:B:1"], timing: "constant", condition: { kind: "less", left: { stat: "progress", of: "self" }, right: 15 }, instructions: [{ verb: "ModifyStat", stat: "cannotLeaveStaging", amount: 1, until: "whileSourceInPlay", holders: MORGAHK_ENEMY }, { verb: "ModifyStat", stat: "leavesStagingWhenDefeated", amount: 1, until: "whileSourceInPlay", holders: MORGAHK_ENEMY }] },
  {
    id: "302070:forced:1",
    cardCode: STAGE_3,
    lines: ["302070:B:2"],
    timing: "forced",
    trigger: "endOfRound",
    instructions: [{ verb: "Each", pick: { type: "enemy", control: "any" }, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }, CAPTURE_EACH("enemyInStaging", MORE_WILD)],
  },
  { id: "302070:constant:2", cardCode: STAGE_3, lines: ["302070:B:3"], timing: "constant", condition: { kind: "count", pick: MORGAHK_ENEMY, min: 1 }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "302070:triggered:1", cardCode: STAGE_3, lines: ["302070:B:3"], timing: "triggered", trigger: "enemyDestroyed", subject: MORGAHK_ENEMY, instructions: [TABLE_FLAG("morgahkDown")] },
];
