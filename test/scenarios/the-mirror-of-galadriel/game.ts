import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { collectionTaken } from "../../../src/campaign/world.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { chooseFirstOrLast, policyIntent, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const galadriel = loadAnyScenario("the-mirror-of-galadriel");

// Test helper. A whole standalone game of The Mirror of Galadriel played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. TODO: say how the players travel, engage and answer the choices this scenario asks.
export const GALADRIEL_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type GaladrielDecks = "strong" | "weak" | "brittle";

export const galadrielLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const galadrielWorld = (decks: GaladrielDecks = "strong") => game.world(decks);
export const galadrielStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type GaladrielPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: GaladrielPolicy = { choose: "first" };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with GALADRIEL_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
//   chooseFirstOrLast(which)  a Choose window takes the first or the last option
//   chooseOption(wanted, otherwise)  a Choose window takes the option `wanted` names for the options offered, else the first or last
//   commitAllBut(reserve, keepHome)  the quest commit: every character but the last `reserve` heroes (and those `keepHome` names)
//   travelFewestQuestPoints(allow)  a travel window: the location with the fewest quest points (one `allow` permits), else decline
//   declineTravel()  a travel window: decline
//   defendFirst(perRound)  a defense window: the first character who may defends (the first `perRound` attacks of a seat's round), else the first hero is undefended
//   undefendedLeastDamaged(except)  a defense window: nobody defends, the least damaged hero takes the attack (the others stay ready to attack)
//   archeryLeastDamaged(skip)  an archery window: all the damage to the least damaged character
//   attackAllTogether(rank, may)  the player attack window: every ready character attacks the enemy of the lowest `rank` (else the first) together
//   attackEach(options)  the player attack window: the first ready character attacks alone, the enemy of the lowest `rank` (else the first); each takes a different enemy when `once`
//   declineAttack()  the player attack window: decline to attack
//   engageUpTo(most, options)  the optional engagement step: engage the enemy of the lowest `rank` (`allow` permits) while engaged with fewer than `most`
//   triggerActions(effectIds, oncePerRound)  an Action or Response of the records named, each time (or once a round) the engine offers it and the seat can pay
//   passCommitWhile(when)  the quest commit: pass without committing while `when` holds
// TODO: the scenario's own answers (where the players travel, who defends, which locations they explore) go in the list, before the auto-player's.
const rules = (policy: GaladrielPolicy): Policy => [chooseFirstOrLast(policy.choose)];

// Every intent is one the reducer listed.
export function galadrielIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: GaladrielPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), GALADRIEL_POLICY, state, ctx, memory);
}

export type GaladrielGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-mirror-of-galadriel/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type GaladrielGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: GaladrielDecks; outcome: "won" | "lost"; policy?: Partial<GaladrielPolicy>; lossReason?: string };

// TODO: the games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost), a few wins (true solo and two-handed, Normal and Nightmare) and a few losses (each way the scenario can be lost), each on a fixed seed.
export const GALADRIEL_GOLDENS: readonly GaladrielGolden[] = [];

const game = standaloneGame<GaladrielDecks, GaladrielPolicy>({
  campaign: cycle,
  scenario: galadriel,
  stats: HERO_STATS,
  // The cards the Wave objectives take from the collection (BuildWaveDeck), as the app's world loads them.
  codes: [...galadriel.cards.map((card) => card.code), ...collectionTaken(EFFECTS, new Set(galadriel.cards.map((card) => card.code)))],
  intent: galadrielIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: GaladrielGolden, ctx: ReduceContext): GaladrielGame => game.playGolden(golden, ctx);
