import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type HeroStats, type PlayedGame } from "../../harness/game-kit.ts";
import { attackEach, chooseOption, commitAllBut, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const shire = loadAnyScenario("the-scouring-of-the-shire");

// Test helper. A whole standalone game of The Scouring of the Shire played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. Frodo Baggins is dealt as the loadout deals him
// (the scenario's `sagaStart`: the first player's hero, in front of the others). The first hero of a seat (Frodo for the first player) quests with the second, and the rest stay ready.
// Nobody defends: the least damaged hero but Frodo takes each attack (a hero that defends is exhausted, so none would be left to attack), then the ready heroes attack one enemy each, the one with hit points left first,
// so that every Ruffian takes lethal damage (the Battle of Bywater's indestructible holds until none has hit points left). Stage 5: the players choose Gríma's Choice as the current quest as soon as it is offered.
// The auto-player alone never attacks, travels to the stone or chooses the side quest, so it never wins.
export const SHIRE_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack; "frodo": strong heroes and a Frodo that dies to the first attack.
export type ShireDecks = "strong" | "weak" | "brittle" | "frodo";

const FRODO = "500006";
// The Ring-bearer's printed numbers are too small for a game of stand-in heroes; each deck gives him its own (the heroes' health is 100 in "strong").
const FRODO_STATS: Record<ShireDecks, Partial<HeroStats>> = { strong: { health: 100, defense: 6, attack: 12 }, weak: {}, brittle: { health: 7 }, frodo: { health: 1, defense: 0 } };
const STATS: Record<ShireDecks, HeroStats> = { strong: HERO_STATS.strong, weak: HERO_STATS.weak, brittle: HERO_STATS.brittle, frodo: HERO_STATS.strong };

// The seats as the loadout deals them: the saga hero in front of the first seat's heroes (src/campaign/briefing.ts, loadoutOf).
export function shireLoadout(seatCount: 1 | 2) {
  const [first, ...rest] = fillerLoadout(seatCount);
  return [{ ...first!, heroes: [FRODO, ...first!.heroes] }, ...rest];
}

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const shireWorld = async (decks: ShireDecks = "strong") => {
  const made = await game.world(decks);
  made.cards.set(FRODO, { ...made.cards.get(FRODO)!, ...FRODO_STATS[decks] });
  return made;
};
export const shireStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type ShirePolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // The least damaged hero but Frodo takes each attack; false: Frodo takes the first.
  shield: boolean;
};
export const DEFAULT_POLICY: ShirePolicy = { choose: "first", shield: true };

const GRIMAS_CHOICE = "500015";
const hitPointsLeft = (state: ScenarioState, enemyId: string, ctx: ReduceContext) => (state.cards[enemyId]?.damage ?? 0) < (ctx.cards.get(state.cards[enemyId]?.code ?? "")?.health ?? 0);

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with SHIRE_POLICY.
const rules = (policy: ShirePolicy): Policy => [
  chooseOption((state, options) => options.find((id) => state.cards[id]?.code === GRIMAS_CHOICE), policy.choose),
  commitAllBut(2),
  travelFewestQuestPoints(),
  engageUpTo(8),
  undefendedLeastDamaged((state, id) => policy.shield && state.cards[id]?.code === FRODO),
  attackEach({ once: true, rank: (state, enemyId, ctx) => (hitPointsLeft(state, enemyId, ctx) ? 0 : 1) }),
];

// Every intent is one the reducer listed.
export function shireIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: ShirePolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), SHIRE_POLICY, state, ctx, memory);
}

export type ShireGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-scouring-of-the-shire/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type ShireGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: ShireDecks; outcome: "won" | "lost"; policy?: Partial<ShirePolicy>; lossReason?: string };

// The games to pin (about 1000 intents in all, .claude/rules/code-standards.md, Test cost): wins true solo and two-handed on Normal and solo on Easy (the five stages, Three-farthing Stone explored, the Ruffians destroyed together, Gríma's
// Choice defeated), and the ways to lose: every player's threat at 50 (heroes too small to quest), every hero destroyed, and Frodo Baggins leaving play.
export const SHIRE_GOLDENS: readonly ShireGolden[] = [
  { name: "solo win", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win on Easy", seatCount: 1, seed: 4, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero destroyed", seatCount: 1, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: Frodo Baggins leaves play", seatCount: 1, seed: 2, difficulty: "Normal", decks: "frodo", outcome: "lost", policy: { shield: false }, lossReason: "Frodo Baggins left play" },
];

const game = standaloneGame<ShireDecks, ShirePolicy>({
  campaign: cycle,
  scenario: shire,
  stats: STATS,
  // TODO: the cards a game loads besides the scenario's piles and its Nightmare deck.
  codes: [FRODO, ...shire.cards.map((card) => card.code)],
  loadout: shireLoadout,
  intent: shireIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: ShireGolden, ctx: ReduceContext): ShireGame => game.playGolden(golden, ctx);
