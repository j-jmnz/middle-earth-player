import type { Condition, Effect, Instruction } from "../../../catalog/boundary.ts";
import { GANDALF_RECORDS } from "./the-mirror-of-galadriel-gandalf.ts";
import { TREACHERY_RECORDS } from "./the-mirror-of-galadriel-treacheries.ts";
import { SHIRE_RECORDS } from "./the-mirror-of-galadriel-shire.ts";
import { MINAS_RECORDS } from "./the-mirror-of-galadriel-minas.ts";
import { LOCATION_RECORDS } from "./the-mirror-of-galadriel-locations.ts";
import { RING_RECORDS } from "./the-mirror-of-galadriel-ring.ts";
import { GONDOR_RECORDS } from "./the-mirror-of-galadriel-gondor.ts";
import { COMMANDER_RECORDS } from "./the-mirror-of-galadriel-commanders.ts";
import { TITLE_RECORDS } from "./the-mirror-of-galadriel-titles.ts";
import { BOON_RECORDS } from "./the-mirror-of-galadriel-boons.ts";
import { WAVE_RECORDS } from "./the-mirror-of-galadriel-waves.ts";

// Records for The Mirror of Galadriel, Set 1 (alep-standalone-scenarios cycle part 5, no campaign card), read from the scan ledger (data/printed/). The stages, Siege of Middle-earth and the Scenario and Villain objectives are here, the Wave objectives in
// the-mirror-of-galadriel-waves.ts. The module choice, the wave decks and the Defense and Time keywords are run by src/rules/families/alep-standalone/mirror/ (the catalog is src/catalog/families/alep-standalone/mirror.ts).
// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-defense, alep.faq-the-mirror-of-galadriel-before-player-setup (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const FIRST_STAGE = "505005";
// Take It Gandalf! is the chosen Villain objective (it lies in the staging area after its Setup).
const GANDALF_PLAYED: Condition = { kind: "canPick", pick: { type: "objective", control: "any", names: ["Take It Gandalf!"] } };
const LAST_TIME = { trigger: "lastTimeCounterRemoved", subject: "self" } as const;
const DEFENSE_AND_TIME: Instruction[] = [{ verb: "ModifyStat", stat: "defenseKeyword", amount: 1, ...WHILE, target: "self" }, { verb: "Time", amount: 2 }];
// "Distribute X damage among characters in play. X is the amount of progress here": the first player (the stage's actor) splits it.
const DISTRIBUTE_PROGRESS: Instruction = { verb: "AssignDamage", amount: { stat: "progress", of: "self" }, pick: { type: "character", control: "any" } };

// "Each player may earn ..." (505005:B:1, 505006:B:2, 505007:B:3): the player takes the boon or declines.
const MAY_EARN = (tiers: ("Tier 1" | "Tier 2")[], random: boolean, when: Condition): Instruction => ({
  verb: "ForEachPlayer",
  order: "firstFirst",
  instructions: [{ verb: "Choose", who: "actor", options: [{ id: "earn", requires: when, instructions: [{ verb: "EarnMirrorBoon", tiers, ...(random ? { random: true as const } : {}) }] }, { id: "decline", instructions: [] }] }],
});
// "If X is less than 5 Per Player and the Commander enemy with the Wave N trait is not in play": X is the progress on the stage.
const LOW_PROGRESS = (wave: string): Condition => ({
  kind: "all",
  conditions: [{ kind: "less", left: { stat: "progress", of: "self" }, right: { players: true, times: 5 } }, { kind: "count", pick: { type: "enemy", control: "any", staging: true, trait: wave }, max: 0 }],
});

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 505005 Things that Yet May Be. A:1 Before Player Setup (the module choice, ahead of the heroes' Setup lines: mirror/setup.ts pushModules); "Do not flip this card over until the end of Setup" holds as the stage turns after Setup.
  // B:1 sets the boons aside and lets each player put their Mirror log's boons into play (Set 1 boons: a later record), then advances.
  { id: "505005:setup:1", cardCode: FIRST_STAGE, lines: ["505005:A:1"], timing: "setup", instructions: [{ verb: "ChooseModuleObjectives" }, { verb: "RemoveUnchosenObjectives" }, { verb: "ResolveChosenObjectives" }] },
  { id: "505005:whenRevealed:1", cardCode: FIRST_STAGE, lines: ["505005:B:1"], timing: "whenRevealed", instructions: [{ verb: "SetAsideBoons" }, { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "PutLogBoonsIntoPlay" }] }, MAY_EARN(["Tier 1"], true, { kind: "mirror", is: "easy" }), { verb: "AdvanceStage" }] },

  // 505006 The First Wave. A:1 a Wall location (2 with 3 or more players) is revealed, then the Wave 1 objective, whose deck is the current one. B:1 Defense and Time 2. B:2 Forced: the first player distributes the progress here as damage among the characters in play (a Tier 1 boon for each player
  // below 5 Per Player progress with no Wave 1 Commander in play: a later record), and the stage advances.
  {
    id: "505006:whenRevealed:1",
    cardCode: "505006",
    lines: ["505006:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "SearchReveal", type: "location", trait: "Wall", who: "actor", deckOnly: true },
      { verb: "SearchReveal", type: "location", trait: "Wall", who: "actor", deckOnly: true, when: { kind: "less", left: 2, right: { players: true } } },
      { verb: "ShuffleEncounterDeck" },
      { verb: "RevealWaveObjective", wave: "wave1" },
      { verb: "SetCurrentWave", wave: "wave1" },
    ],
  },
  { id: "505006:constant:1", cardCode: "505006", lines: ["505006:B:1"], timing: "constant", instructions: DEFENSE_AND_TIME },
  { id: "505006:forced:1", cardCode: "505006", lines: ["505006:B:2"], timing: "forced", ...LAST_TIME, instructions: [DISTRIBUTE_PROGRESS, MAY_EARN(["Tier 1"], true, LOW_PROGRESS("Wave 1")), { verb: "AdvanceStage" }] },

  // 505007 The Second Wave. A:1 the Wave 1 deck and the encounter discard pile shuffle into the encounter deck, the Wave 2 objective is revealed and its deck is the current one. B:1 Defense and Time 2. B:2 Commander enemies are immune to player card effects. B:3 as 505006:B:2 for Wave 2 (a Tier 1 or Tier 2 boon: a later record).
  {
    id: "505007:whenRevealed:1",
    cardCode: "505007",
    lines: ["505007:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ShuffleWaveIntoEncounter", wave: "wave1" }, { verb: "RevealWaveObjective", wave: "wave2" }, { verb: "SetCurrentWave", wave: "wave2" }],
  },
  { id: "505007:constant:1", cardCode: "505007", lines: ["505007:B:1"], timing: "constant", instructions: DEFENSE_AND_TIME },
  { id: "505007:constant:2", cardCode: "505007", lines: ["505007:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, ...WHILE, holders: { type: "enemy", control: "any", trait: "Commander", staging: true } }] },
  { id: "505007:forced:1", cardCode: "505007", lines: ["505007:B:3"], timing: "forced", ...LAST_TIME, instructions: [DISTRIBUTE_PROGRESS, MAY_EARN(["Tier 1", "Tier 2"], false, LOW_PROGRESS("Wave 2")), { verb: "AdvanceStage" }] },

  // 505008 The Villain. A:1 the Wave 2 deck and the discard pile shuffle into the encounter deck, the set-aside Villain is revealed and its deck is the current one. B:1 Defense and Time 2. B:2 X is 10 Per Player quest points; the Villain cannot take damage while a Commander is in play.
  // B:3 the players lose when the stage is defeated or its last time counter goes.
  {
    id: "505008:whenRevealed:1",
    cardCode: "505008",
    lines: ["505008:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ShuffleWaveIntoEncounter", wave: "wave2" },
      // Take It Gandalf! (506072:B:1) replaces the reveal of the set-aside Villain with its own flip.
      { verb: "RevealWaveObjective", wave: "villain", when: { kind: "not", condition: GANDALF_PLAYED } },
      { verb: "TriggerGandalfFlip", when: GANDALF_PLAYED },
      { verb: "SetCurrentWave", wave: "villain" },
    ],
  },
  { id: "505008:constant:1", cardCode: "505008", lines: ["505008:B:1"], timing: "constant", instructions: DEFENSE_AND_TIME },
  { id: "505008:constant:2", cardCode: "505008", lines: ["505008:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { players: true, times: 10 }, ...WHILE, target: "self" }] },
  // B:2 too: While any Commander enemy is in play the Villain enemy cannot take damage.
  { id: "505008:constant:3", cardCode: "505008", lines: ["505008:B:2"], timing: "constant", condition: { kind: "enemyInPlay", trait: "Commander", is: true }, instructions: [{ verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, ...WHILE, holders: { type: "enemy", control: "any", trait: "Villain", staging: true } }] },
  { id: "505008:forced:1", cardCode: "505008", lines: ["505008:B:3"], timing: "forced", ...LAST_TIME, instructions: [{ verb: "LoseGame", reason: "The last time counter left The Villain" }] },
  // The last stage holds the loss (`holdsWin`: no stage follows it, so defeating it does not win); its own Forced effect loses the game as it is defeated.
  { id: "505008:constant:4", cardCode: "505008", lines: ["505008:B:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "holdsWin", amount: 1, ...WHILE, target: "self" }] },
  { id: "505008:forced:2", cardCode: "505008", lines: ["505008:B:3"], timing: "forced", trigger: "questCardDefeated", subject: "self", instructions: [{ verb: "LoseGame", reason: "The Villain stage was defeated" }] },

  // 505019 Siege of Middle-earth. A:1 each player can have an active location (the rule: families/alep-standalone/mirror, per-player active locations). A:2 Forced: at the beginning of the staging step each player in turn order reveals the top card of the current wave deck, and may engage it if it is an enemy.
  { id: "505019:constant:1", cardCode: "505019", lines: ["505019:A:1"], timing: "constant", instructions: [] },
  { id: "505019:forced:1", cardCode: "505019", lines: ["505019:A:2"], timing: "forced", trigger: "stagingStepBegins", condition: { kind: "mirror", is: "siegeForced" }, instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RevealFromWaveDeck" }] }] },

  ...TITLE_RECORDS,
  ...WAVE_RECORDS,
  ...COMMANDER_RECORDS,
  ...GONDOR_RECORDS,
  ...RING_RECORDS,
  ...LOCATION_RECORDS,
  ...MINAS_RECORDS,
  ...SHIRE_RECORDS,
  ...TREACHERY_RECORDS,
  ...GANDALF_RECORDS,
  ...BOON_RECORDS,
];

export const AUTHORED_REPLACES: readonly string[] = [];
