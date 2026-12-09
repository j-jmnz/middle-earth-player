import type { Condition, Effect } from "../../../catalog/boundary.ts";
import { EACH_PLAYER, NAMED } from "./blood-in-the-isen-kit.ts";

// The records of the three quest cards of Blood in the Isen (306207 Crossing the Fords, 306208 The Battle is Joined, 306209 The Flight of Ealdwulf); the readings are in docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Setup and the stages.
// Rules: rr.quest-advancement, rr.cannot, rr.search, rr.reveal, rr.destroy (data/rules/entries.json).
const GRIMREDE = "306194";
const EALDWULF = "306192";
const NOT_FIRST: Condition = { kind: "not", condition: { kind: "firstPlayer" } };
const POINTS_LEFT: Condition = { kind: "isen", where: "pointsLeft" };

export const STAGES: readonly Effect[] = [
  // 306207 Crossing the Fords. A:1 Setup: the piles place Ealdwulf, the objective, Grimrede and West Bank; each other player searches the encounter deck for a different enemy and adds it to the staging area; the deck is shuffled.
  {
    id: "306207:setup:1",
    cardCode: "306207",
    lines: ["306207:A:1"],
    timing: "setup",
    instructions: [EACH_PLAYER([{ verb: "SearchMove", type: "enemy", to: "staging", different: true, deckOnly: true, when: NOT_FIRST }]), { verb: "ShuffleEncounterDeck" }],
  },
  // B:1 Grimrede cannot be optionally engaged or take damage. B:2 the stage cannot be defeated while West Bank is in play.
  {
    id: "306207:constant:1",
    cardCode: "306207",
    lines: ["306207:B:1"],
    timing: "constant",
    instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: NAMED("Grimrede") }, { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: NAMED("Grimrede") }],
  },
  { id: "306207:constant:2", cardCode: "306207", lines: ["306207:B:2"], timing: "constant", condition: { kind: "inPlay", code: "306195", is: true }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 306208 The Battle is Joined. A:1 the discard pile is shuffled into the deck; cards are discarded until X enemies are discarded (the players less 1), and each goes to the staging area.
  { id: "306208:whenRevealed:1", cardCode: "306208", lines: ["306208:A:1"], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard" }, { verb: "DiscardUntilEnemies", perPlayer: 1, less: 1, to: "staging" }] },
  // B:1 Grimrede engages the first player at all times; enemies get -10 engagement cost and cannot be optionally engaged.
  {
    id: "306208:constant:1",
    cardCode: "306208",
    lines: ["306208:B:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "engagesFirst", amount: 1, until: "whileSourceInPlay", holders: NAMED("Grimrede") },
      { verb: "ModifyStat", stat: "engagementCost", amount: -10, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true } },
      { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", target: "table" },
    ],
  },
  // B:2 the Fords objective holds at most 15 tokens (side A).
  { id: "306208:constant:2", cardCode: "306208", lines: ["306208:B:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "fordsCap", amount: 15, until: "whileSourceInPlay", target: "table" }] },
  // B:3 Grimrede cannot be defeated while the stage has quest points left; the stage cannot be defeated unless he is in the victory display.
  { id: "306208:constant:3", cardCode: "306208", lines: ["306208:B:3"], timing: "constant", condition: POINTS_LEFT, instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, until: "whileSourceInPlay", holders: NAMED("Grimrede") }] },
  { id: "306208:constant:4", cardCode: "306208", lines: ["306208:B:3"], timing: "constant", condition: { kind: "inVictory", code: GRIMREDE, is: false }, instructions: [{ verb: "Restrict", what: "advance" }] },

  // 306209 The Flight of Ealdwulf. A:1 the phase ends; the first player adds Ealdwulf to the staging area; each other player searches the encounter deck and discard pile for a Rohan Renegade and engages it; the deck is shuffled; the Fords objective turns over with its tokens.
  {
    id: "306209:whenRevealed:1",
    cardCode: "306209",
    lines: ["306209:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "EndPhase" }, { verb: "AddSetAsideToStaging", code: EALDWULF }, EACH_PLAYER([{ verb: "SearchMove", type: "enemy", title: "Rohan Renegade", to: "engaged", when: NOT_FIRST }]), { verb: "ShuffleEncounterDeck" }, { verb: "FlipFords" }],
  },
  // B:1 Ealdwulf cannot be optionally engaged while the stage has quest points left. B:2 after a player reduces their threat, they distribute that much damage among their characters. B:3 the stage cannot be defeated while he is in play; his destruction wins the game.
  { id: "306209:constant:1", cardCode: "306209", lines: ["306209:B:1"], timing: "constant", condition: POINTS_LEFT, instructions: [{ verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, until: "whileSourceInPlay", holders: NAMED("Ealdwulf") }] },
  { id: "306209:forced:1", cardCode: "306209", lines: ["306209:B:2"], timing: "forced", trigger: "threatLowered", instructions: [{ verb: "AssignDamage", amount: { x: true }, pick: { type: "character", control: "you" } }] },
  { id: "306209:constant:2", cardCode: "306209", lines: ["306209:B:3"], timing: "constant", condition: { kind: "inPlay", code: EALDWULF, is: true }, instructions: [{ verb: "Restrict", what: "advance" }] },
  { id: "306209:triggered:1", cardCode: "306209", lines: ["306209:B:3"], timing: "triggered", trigger: "enemyDestroyed", subject: { type: "enemy", control: "any", names: ["Ealdwulf"] }, instructions: [{ verb: "WinGame" }] },
];
