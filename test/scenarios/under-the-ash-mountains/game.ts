import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackAllTogether, chooseFirstOrLast, commitAllBut, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const mountains = loadAnyScenario("under-the-ash-mountains");

// Test helper. A whole standalone game of Under the Ash Mountains played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players quest with all but one character,
// travel to the location with the fewest quest points, engage the enemies of the staging area and attack together; every Choose window takes the first option. The big-number heroes clear both stages in a few rounds, before the
// decks (22106:B:2) run out. The weak heroes cannot quest, so the decks run out first (the threat of 50 is never reached: the clock is shorter).
export const MOUNTAINS_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the decks run out first (22106:B:2) and threat 50 is not reached; "brittle": strong questers that die to an attack.
export type MountainsDecks = "strong" | "weak" | "brittle";

export const mountainsLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const mountainsWorld = (decks: MountainsDecks = "strong") => game.world(decks);
export const mountainsStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type MountainsPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: MountainsPolicy = { choose: "first" };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with MOUNTAINS_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
//   chooseFirstOrLast(which)  a Choose window takes the first or the last option
//   chooseOption(wanted, otherwise)  a Choose window takes the option `wanted` names for the options offered, else the first or last
//   commitAllBut(reserve, keepHome)  the quest commit: every character but the last `reserve` heroes (and those `keepHome` names)
//   travelFewestQuestPoints(allow)  a travel window: the location with the fewest quest points (one `allow` permits), else decline
//   declineTravel()  a travel window: decline
//   defendFirst(perRound)  a defense window: the first character who may defends (the first `perRound` attacks of a seat's round), else the first hero is undefended
//   undefendedLeastDamaged(except)  a defense window: nobody defends, the least damaged hero takes the attack (the others stay ready to attack)
//   archeryLeastDamaged(skip)  an archery window: all the damage to the least damaged character
//   attackAllTogether(rank, may)  the player attack window: every ready character attacks the enemy of the lowest `rank` (else the first) together
//   attackEach(options)  the player attack window: the first ready character attacks alone, so each takes a different enemy when `once`
//   declineAttack()  the player attack window: decline to attack
//   engageUpTo(most, options)  the optional engagement step: engage the enemy of the lowest `rank` (`allow` permits) while engaged with fewer than `most`
//   triggerActions(effectIds, oncePerRound)  an Action or Response of the records named, each time (or once a round) the engine offers it and the seat can pay
//   passCommitWhile(when)  the quest commit: pass without committing while `when` holds
const rules = (policy: MountainsPolicy): Policy => [chooseFirstOrLast(policy.choose), travelFewestQuestPoints(), commitAllBut(1), archeryLeastDamaged(), undefendedLeastDamaged(), engageUpTo(), attackAllTogether()];

// Every intent is one the reducer listed.
export function mountainsIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: MountainsPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), MOUNTAINS_POLICY, state, ctx, memory);
}

export type MountainsGame = PlayedGame;

// The goldens (src/campaign/scenarios/under-the-ash-mountains/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type MountainsGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: MountainsDecks; outcome: "won" | "lost"; policy?: Partial<MountainsPolicy>; lossReason?: string };

export const MOUNTAINS_GOLDENS: readonly MountainsGolden[] = [
  { name: "true solo, won, Normal", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Normal", seatCount: 2, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Easy", seatCount: 2, seed: 1, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "true solo, lost, the deck runs out", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "true solo, lost, every hero destroyed", seatCount: 1, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<MountainsDecks, MountainsPolicy>({
  campaign: cycle,
  scenario: mountains,
  stats: HERO_STATS,
  // The scenario's own cards: it has no Nightmare deck.
  codes: [...mountains.cards.map((card) => card.code)],
  intent: mountainsIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: MountainsGolden, ctx: ReduceContext): MountainsGame => game.playGolden(golden, ctx);
