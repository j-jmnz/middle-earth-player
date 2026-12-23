import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, attackEach, chooseOption, commitAllBut, defendFirst, engageUpTo, policyIntent, travelFewestQuestPoints, triggerActions, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const bree = loadAnyScenario("strange-news-in-bree");

// Test helper. A whole standalone game of Strange News in Bree played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players chase the Scheme side quests, then Tribute to Gaur, then give Bree the town back.
export const BREE_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type BreeDecks = "strong" | "weak" | "brittle";

export const breeLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const breeWorld = (decks: BreeDecks = "strong") => game.world(decks);
export const breeStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type BreePolicy = {
  // How many of each seat's heroes stay home from the quest to block and to attack.
  reserve: number;
  // Wolfsbane Jack holds off the quest and blocks every attack he may, and the players leave the Response of Control the Town unused: the way to lose him.
  jackBlocks: boolean;
};
export const DEFAULT_POLICY: BreePolicy = { reserve: 1, jackBlocks: false };

const TRIBUTE = "308020";
const TOWN = "308023";
// Wolfsbane Jack, side B of Tribute to Gaur.
const JACK = "308020~back";
const SCHEMES = ["308012", "308013", "308014", "308015", "308016", "308017"];
// The current quest, the first one offered of: a Scheme (they advance stage 2), Tribute to Gaur (stage 3), then Control the Town (the way to win).
const QUESTS = [...SCHEMES, TRIBUTE, TOWN];
// The answers to the scenario's printed choices, the cheapest for the players first (src/play/words/asks/strange-news-in-bree.ts holds the ids): pay in threat and not in resources, keep the Town's progress, take Orc-eyes's attack on a hero.
const ANSWERS = ["threat", "willpower", "enemy", "attack", "damage", "heal"];

const currentQuest = chooseOption((state, options) => {
  const code = (id: string) => state.cards[id]?.code ?? "";
  const quest = options.filter((id) => QUESTS.includes(code(id))).sort((left, right) => QUESTS.indexOf(code(left)) - QUESTS.indexOf(code(right)))[0];
  return quest ?? ANSWERS.find((id) => options.includes(id));
});

const isJack = (state: ScenarioState, id: string): boolean => state.cards[id]?.code === JACK;
const jackDefends: Rule = (state, ctx) => {
  if (state.window?.kind !== "defense" || !legalIntents(state, ctx).some((intent) => intent.type === "DeclareDefender")) return null;
  const jack = legalTargets(state, { type: "DeclareDefender" }, ctx).find((id) => isJack(state, id));
  return jack ? { type: "DeclareDefender", defenderId: jack } : null;
};

// The policy (test/harness/policy-kit.ts), tried in order, then the auto-player with BREE_POLICY:
//   the current quest and the printed choices (above); the Response of Control the Town that gives Bree the town back (308023:B:3);
//   all but the reserve commit; travel to the location with the fewest quest points; engage up to three enemies; block, then each character attacks its own enemy.
const rules = (policy: BreePolicy): Policy => [
  currentQuest,
  ...(policy.jackBlocks ? [jackDefends] : [triggerActions(["308023:response:1"])]),
  commitAllBut(policy.reserve, (state, id) => policy.jackBlocks && isJack(state, id)),
  travelFewestQuestPoints(),
  engageUpTo(3),
  defendFirst(),
  attackEach({ once: true }),
  attackAllTogether(),
];

// Every intent is one the reducer listed.
export function breeIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: BreePolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), BREE_POLICY, state, ctx, memory);
}

export type BreeGame = PlayedGame;

// The goldens (src/campaign/scenarios/strange-news-in-bree/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type BreeGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: BreeDecks; outcome: "won" | "lost"; policy?: Partial<BreePolicy>; lossReason?: string };

// The goldens: a win true solo and two-handed, and each way to lose (every player at 50 threat, every hero dead, Wolfsbane Jack leaving play, 308020:B:3). About 400 intents in all. No Nightmare deck.
export const BREE_GOLDENS: readonly BreeGolden[] = [
  { name: "true solo win", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "true solo loss: threat", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: heroes", seatCount: 2, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "true solo loss: Wolfsbane Jack", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "Wolfsbane Jack left play", policy: { jackBlocks: true } },
];

const game = standaloneGame<BreeDecks, BreePolicy>({
  campaign: cycle,
  scenario: bree,
  stats: HERO_STATS,
  codes: [...bree.cards.map((card) => card.code)],
  intent: breeIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: BreeGolden, ctx: ReduceContext): BreeGame => game.playGolden(golden, ctx);
