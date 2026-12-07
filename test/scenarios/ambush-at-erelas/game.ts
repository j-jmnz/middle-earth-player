import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { characters, legalAttackEnemies } from "../../../src/rules/combat/combat.ts";
import { legalIntents, legalTargets } from "../../../src/rules/engine/reduce.ts";
import { chooseFirstOrLast, commitAllBut, declineAttack, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const erelas = loadAnyScenario("ambush-at-erelas");

// Test helper. A whole standalone game of Ambush at Erelas played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players keep all but one hero at home
// (the quest has no points to make: stage 1B needs destroyed enemies and stage 2B the Brigand Ringleader), take no defender (every attack is undefended, so every hero stays ready), engage every enemy, and each ready hero attacks a different enemy,
// the Brigand Ringleader first. A choice takes the first option. The players travel to the location with the fewest quest points when they may.
export const ERELAS_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type ErelasDecks = "strong" | "weak" | "brittle";

export const erelasLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const erelasWorld = (decks: ErelasDecks = "strong") => game.world(decks);
export const erelasStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type ErelasPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // Heroes kept out of the quest (the last ones of the seat).
  keepHome: number;
};
export const DEFAULT_POLICY: ErelasPolicy = { choose: "first", keepHome: 2 };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with ERELAS_POLICY. A rule answers its own window and returns null for any other.

const RINGLEADER = "300047";

// The player attack window: each ready hero attacks a different enemy, the Brigand Ringleader first (it takes 5 damage a round at most, so one attacker is all it needs), then the enemy with the fewest hit points left.
const attackSpread: Rule = (state, ctx) => {
  if (state.window?.kind !== "playerAttack" || !legalIntents(state, ctx).some((intent) => intent.type === "DeclareAttackers")) return null;
  const seat = state.activeSeat;
  const left = (id: string) => (ctx.cards.get(state.cards[id]?.code ?? "")?.health ?? 0) - (state.cards[id]?.damage ?? 0);
  for (const id of characters(state, seat, ctx.cards)) {
    if (legalTargets(state, { type: "DeclareAttackers", cardId: id }, ctx).length === 0) continue;
    const enemies = legalAttackEnemies(state, seat, id, ctx.cards).filter((enemyId) => !state.declaredAttacks.includes(`${seat}:${enemyId}`));
    const rank = (enemyId: string) => (state.cards[enemyId]?.code === RINGLEADER ? -1000 : left(enemyId));
    const enemy = [...enemies].sort((a, b) => rank(a) - rank(b))[0];
    if (enemy) return { type: "DeclareAttackers", enemyId: enemy, attackerIds: [id] };
  }
  return null;
};

const rules = (policy: ErelasPolicy): Policy => [chooseFirstOrLast(policy.choose), commitAllBut(policy.keepHome), travelFewestQuestPoints(), engageUpTo(10), attackSpread, declineAttack(), undefendedLeastDamaged()];

// Every intent is one the reducer listed.
export function erelasIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: ErelasPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), ERELAS_POLICY, state, ctx, memory);
}

export type ErelasGame = PlayedGame;

// The goldens (src/campaign/scenarios/ambush-at-erelas/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type ErelasGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: ErelasDecks; outcome: "won" | "lost"; policy?: Partial<ErelasPolicy>; lossReason?: string };

// The games to pin (.claude/rules/code-standards.md, Test cost): a true solo win on Normal, two-handed wins on Normal and Easy, and the two ways to lose, each true solo and two-handed: every player's threat at 50 ("weak" heroes cannot quest)
// and every hero dead ("brittle" heroes die to the Brigands' attacks). A win destroys the Brigand Ringleader, which wins the game at once.
export const ERELAS_GOLDENS: readonly ErelasGolden[] = [
  { name: "solo win", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "Easy two-handed win", seatCount: 2, seed: 4, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 4, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero dead", seatCount: 1, seed: 8, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: threat 50", seatCount: 2, seed: 6, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<ErelasDecks, ErelasPolicy>({
  campaign: cycle,
  scenario: erelas,
  stats: HERO_STATS,
  codes: erelas.cards.map((card) => card.code),
  intent: erelasIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: ErelasGolden, ctx: ReduceContext): ErelasGame => game.playGolden(golden, ctx);
