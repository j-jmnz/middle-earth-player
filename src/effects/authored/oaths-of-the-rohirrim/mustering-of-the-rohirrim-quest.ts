import type { Effect } from "../../../catalog/boundary.ts";

import { ASSASSIN_ENEMY, EACH_PLAYER, MASSING, PLACE_TOKEN, SELF_FLAG, STAGE_1, STAGE_2, STAGE_3 } from "./mustering-of-the-rohirrim-kit.ts";

// The three quest cards of Mustering of the Rohirrim and Massing at the Isen (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: Setup and the quest cards, Massing at the Isen and the Massing deck). The piles place Massing at the Isen and Deeping-stream, the Massing cards, Írensaga, Orc-host Remnant,
// the Assassins and the Mustering side quests; the Setup record searches the Traitors. Stage 3B's win is the end of the last quest stage: the stage is defeated and the engine wins the game.
export const QUEST_RECORDS: readonly Effect[] = [
  // 305179 Oaths of the Rohirrim (stage 1). A:1 Setup (the rest of the line is the piles'): in player order each player searches the encounter deck for a Traitor enemy with a title no earlier search found and adds it to the staging area, not revealed; the deck is shuffled.
  // B:1 each player in turn either places a token on Massing at the Isen or reveals an encounter card.
  {
    id: "305179:setup:1",
    cardCode: STAGE_1,
    lines: ["305179:A:1"],
    timing: "setup",
    instructions: [EACH_PLAYER([{ verb: "SearchMove", trait: "Traitor", type: "enemy", to: "staging", deckOnly: true, different: true }, { verb: "AnnounceAddedToStaging" }]), { verb: "ShuffleEncounterDeck" }],
  },
  {
    id: "305179:whenRevealed:1",
    cardCode: STAGE_1,
    lines: ["305179:B:1"],
    timing: "whenRevealed",
    instructions: [EACH_PLAYER([{ verb: "Choose", who: "actor", options: [{ id: "token", instructions: [PLACE_TOKEN] }, { id: "reveal", instructions: [{ verb: "RevealEncounter" }] }] }])],
  },

  // 305180 Seeking Support (stage 2). A:1 the first player chooses a set-aside Mustering side quest and reveals it. B:1 the main quest cannot be the current quest during the quest phase. B:2 Forced: when a Mustering side quest is defeated it is flipped and revealed; then the first player chooses another set-aside Mustering side quest and reveals it, or with none the quest advances to stage 3A.
  { id: "305180:whenRevealed:1", cardCode: STAGE_2, lines: ["305180:A:1"], timing: "whenRevealed", instructions: [{ verb: "RevealMustering" }] },
  { id: "305180:constant:1", cardCode: STAGE_2, lines: ["305180:B:1"], timing: "constant", instructions: [SELF_FLAG("cannotBeCurrentQuest")] },
  {
    id: "305180:forced:1",
    cardCode: STAGE_2,
    lines: ["305180:B:2"],
    timing: "forced",
    trigger: "questDefeated",
    subject: { type: "card", control: "any", sideQuest: true, trait: "Mustering" },
    instructions: [{ verb: "FlipMustering" }, { verb: "RevealMustering", advanceIfNone: true }],
  },

  // 305181 Halls of Ealdwulf (stage 3). A:1 one token for each player on Massing at the Isen, then every set-aside Assassin joins the staging area, not revealed. B:1 Assassin enemies are immune to player card effects. B:2 this stage cannot be defeated while an Assassin enemy is in play.
  {
    id: "305181:whenRevealed:1",
    cardCode: STAGE_3,
    lines: ["305181:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "Repeat", times: { players: true }, instructions: [{ verb: "PlaceDamageOn", code: MASSING, amount: 1 }] }, { verb: "AddSetAsideToStaging", trait: "Assassin", all: true }],
  },
  { id: "305181:constant:1", cardCode: STAGE_3, lines: ["305181:B:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: ASSASSIN_ENEMY }] },
  { id: "305181:constant:2", cardCode: STAGE_3, lines: ["305181:B:2"], timing: "constant", condition: { kind: "enemyInPlay", trait: "Assassin", is: true }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 305168 Massing at the Isen (an objective in the staging area). A:1 a token at the end of the round. A:2 the constant check of Massing (eorl/massing/check.ts): with 5 or more tokens, 5 come off and the top card of the Massing deck is revealed; with none to reveal the players lose.
  { id: "305168:forced:1", cardCode: MASSING, lines: ["305168:A:1"], timing: "forced", trigger: "endOfRound", instructions: [PLACE_TOKEN] },
  { id: "305168:constant:1", cardCode: MASSING, lines: ["305168:A:2"], timing: "constant", instructions: [SELF_FLAG("massingCheck")] },
];
