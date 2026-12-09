import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { HERO_STATS, STRONG_HEROES, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackEach, chooseFirstOrLast, declineAttack, defendFirst, engageUpTo, policyIntent, triggerActions, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";
import { allyCard } from "../../harness/scene-kit.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const rohirrim = loadAnyScenario("mustering-of-the-rohirrim");

// Test helper. A whole standalone game of Mustering of the Rohirrim played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// allies (a copy of one stand-in ally), so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players
// choose a threat raise over a damage token on Massing at the Isen (a token only once the threat is high), reveal and defeat the three Mustering side quests one at a time (travelling to Irensaga), engage every enemy, and attack
// each enemy with one hero (the Assassins first once stage 3 holds them), nobody defends.
export const ROHIRRIM_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type RohirrimDecks = "strong" | "weak" | "brittle";

// The stand-in allies of the decks: copies of one free ally of 2 attack, 2 defense and 4 hit points (no willpower: the heroes quest). Bitter Betrayal and Scattered to the Winds need an ally in play.
export const ALLY = "ally1";
const ALLY_CARD = allyCard(ALLY, 0, { willpower: 0, attack: 2, defense: 2, health: 4 });
export const rohirrimLoadout = (seatCount: 1 | 2): LoadoutSeat[] => {
  const seat = (heroes: readonly string[]) => ({ heroes: [...heroes], deck: Array.from({ length: 30 }, () => ALLY) });
  return seatCount === 1 ? [seat(STRONG_HEROES.slice(0, 3))] : [seat(STRONG_HEROES.slice(0, 3)), seat(STRONG_HEROES.slice(3, 6))];
};

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function rohirrimWorld(decks: RohirrimDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  return world;
}
export const rohirrimStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty, rohirrimLoadout(seatCount));

export type RohirrimPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
  // The threat from which the players take the damage token on Massing at the Isen in place of a threat raise.
  tokenAt: number;
  // Nobody defends: the least damaged hero takes each attack (the heroes of the "brittle" decks die to it).
  defend: boolean;
};
export const DEFAULT_POLICY: RohirrimPolicy = { choose: "first", tokenAt: 40, defend: false };

const STAGE_3 = "305181";
const ASSASSINS = ["305161", "305162", "305163"];
const REMNANT = "305160";
const IRENSAGA = "305164";
const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";

// The first player's choice among the set-aside side quests and the current quest question ("main" or a side quest in the staging area): a side quest, never the main stage.
const sideQuest: Rule = (state) => {
  if (state.window?.kind !== "choose") return null;
  const options = state.window.options;
  const quests = options.filter((id) => id !== "main" && ["305165", "305166", "305167"].includes(codeOf(state, id)) || ["305165", "305166", "305167"].includes(id));
  return options.length > 0 && quests.length === options.length - (options.includes("main") ? 1 : 0) && quests.length > 0 ? { type: "Choose", optionId: quests[0]! } : null;
};

// "Place 1 damage token on Massing at the Isen or ...": the other option, until the threat is high (a threat raise is far from 50; the tokens bring the Massing cards and the loss).
const spareMassing = (policy: RohirrimPolicy): Rule => (state) => {
  if (state.window?.kind !== "choose" || !state.window.options.includes("token")) return null;
  const other = state.window.options.find((option) => option !== "token");
  const threat = Math.max(...state.seats.filter((seat) => !seat.eliminated).map((seat) => seat.threat));
  return { type: "Choose", optionId: other == null || threat >= policy.tokenAt ? "token" : other };
};

// The travel window: Irensaga when it is a choice (Winter in Westemnet is defeated when it is explored), else no travel.
const toIrensaga: Rule = (state) => {
  if (state.window?.kind !== "travel") return null;
  const where = Object.values(state.cards).find((card) => card.code === IRENSAGA && card.zone === "staging");
  return where ? { type: "Travel", locationId: where.id } : { type: "DeclineTravel" };
};

// The attack: the Remnant first (it must be destroyed for Road to Ruin), the Assassins first in stage 3 and last before it (they take no damage), every other enemy between.
const rankEnemy = (state: ScenarioState, id: string): number => {
  const code = codeOf(state, id);
  if (code === REMNANT) return 0;
  if (ASSASSINS.includes(code)) return codeOf(state, state.questStage) === STAGE_3 ? 0 : 2;
  return 1;
};

// The quest commit: the first ready hero of the seat quests (a second when the staging area's threat is more than 20), so the others stay ready to attack; allies stay home.
const questers: Rule = (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return null;
  const heroes = legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.seats[state.activeSeat]?.heroes.includes(id));
  const threat = state.staging.reduce((sum, id) => sum + (ctx.cards.get(codeOf(state, id))?.threat ?? 0), 0);
  return heroes.length > 0 ? { type: "Commit", cardIds: heroes.slice(0, threat > 20 ? 2 : 1) } : null;
};

const rules = (policy: RohirrimPolicy): Policy => [
  sideQuest,
  questers,
  spareMassing(policy),
  toIrensaga,
  triggerActions(["305165:action:1", "305166:action:1"], true),
  engageUpTo(10),
  attackEach({ once: true, rank: (state, id) => rankEnemy(state, id) }),
  declineAttack(),
  ...(policy.defend ? [defendFirst()] : [undefendedLeastDamaged()]),
  archeryLeastDamaged(),
  chooseFirstOrLast(policy.choose),
];

// Every intent is one the reducer listed.
export function rohirrimIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: RohirrimPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), { ...ROHIRRIM_POLICY, play: Object.values(state.cards).some((card) => card.code === ALLY) }, state, ctx, memory);
}

// The saved decklists' answer (scripts/e2e/oaths-of-the-rohirrim/mustering-of-the-rohirrim.ts): the same rules, every token taken (the Massing deck runs dry), with the real cards of the decks played and their Actions used.
export function rohirrimSavedIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>): PlayerIntent {
  return policyIntent(rules({ ...DEFAULT_POLICY, tokenAt: 0 }), { ...ROHIRRIM_POLICY, play: true, act: true }, state, ctx, memory);
}

export type RohirrimGame = PlayedGame;

// The goldens (src/campaign/scenarios/mustering-of-the-rohirrim/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type RohirrimGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: RohirrimDecks; outcome: "won" | "lost"; policy?: Partial<RohirrimPolicy>; lossReason?: string };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost). The wins: true solo on Normal that takes every damage token (the 5th token falls inside an attack and the Massing card waits for its end), two-handed on
// Normal (an Assassin moves from one player to the other) and true solo on Easy; each wins by flipping the three Mustering side quests, destroying the Assassins and filling stage 3B. The losses: every seat out on threat 50 (heroes too small to quest),
// every hero dead (two-handed) and the Massing deck empty at a reveal (solo, every token taken).
export const ROHIRRIM_GOLDENS: readonly RohirrimGolden[] = [
  { name: "solo win: every token taken, the 5th inside an attack", seatCount: 1, seed: 29, difficulty: "Normal", decks: "strong", outcome: "won", policy: { tokenAt: 0 } },
  { name: "two-handed win: an Assassin moves between the players", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win on Easy", seatCount: 1, seed: 4, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: the Massing deck empty", seatCount: 1, seed: 5, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { tokenAt: 0 }, lossReason: "The Massing deck was empty" },
];

const game = standaloneGame<RohirrimDecks, RohirrimPolicy>({
  campaign: cycle,
  scenario: rohirrim,
  stats: HERO_STATS,
  codes: [...rohirrim.cards.map((card) => card.code)],
  intent: rohirrimIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: RohirrimGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): RohirrimGame => game.playGolden(golden, ctx, { trail: options.trail, loadout: rohirrimLoadout(golden.seatCount) });
