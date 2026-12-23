import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, chooseOption, commitAllBut, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const sundown = loadAnyScenario("sundown-on-the-shire");

// Test helper. A whole standalone game of Sundown on the Shire played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players leave when the policy says (After Breakfast by
// default), travel to the first location they may, quest with everyone, defend with the first character that may, never attack and answer every other choice with the first option. Each player's Chicken stays home, since it has
// no Willpower of its own to lose; the decks "lax" let it quest, the other way for a Chicken to be hurt.
export const SUNDOWN_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest; "brittle": strong questers that die to an attack; "steady": strong attackers that quest slowly.
export type SundownDecks = "strong" | "weak" | "brittle" | "steady";

export const sundownLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const sundownWorld = (decks: SundownDecks = "strong") => game.world(decks);
export const sundownStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type SundownPolicy = {
  // When the players leave (the first player's choice at Setup, 307099:A:1).
  depart: "breakfast" | "secondBreakfast" | "luncheon";
  // From stage 2 on, two heroes stay home from the quest, nobody defends on stage 3 and every ready character attacks Packleader: he arrives in the round that ends stage 3, so he is defeated then or not at all (307101:B:3).
  hunt: boolean;
};
export const DEFAULT_POLICY: SundownPolicy = { depart: "breakfast", hunt: false };

const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const PACKLEADER = "307063";

// The policy (test/harness/policy-kit.ts): the departure the policy names, else the first option of a choice; the hunt's commit and attack; then the auto-player's answer with SUNDOWN_POLICY.
function rules(policy: SundownPolicy): Policy {
  const depart = chooseOption((_state, options) => (options.includes(policy.depart) ? policy.depart : undefined));
  if (!policy.hunt) return [depart];
  const keep = commitAllBut(2);
  const hunt = attackAllTogether((state, id) => (state.cards[id]?.code === PACKLEADER ? 0 : 1));
  const open = undefendedLeastDamaged();
  const on = (rule: Rule, ...stages: string[]): Rule => (state, ctx, memory) => (stages.includes(stageOf(state) ?? "") ? rule(state, ctx, memory) : null);
  return [depart, on(keep, "307100", "307101"), on(open, "307101"), on(hunt, "307101")];
}

// Every intent is one the reducer listed.
export function sundownIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: SundownPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), SUNDOWN_POLICY, state, ctx, memory);
}

export type SundownGame = PlayedGame;

// The goldens (src/campaign/scenarios/sundown-on-the-shire/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type SundownGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: SundownDecks; outcome: "won" | "lost"; policy?: Partial<SundownPolicy>; lossReason?: string };

// The games (under 500 intents in all, .claude/rules/code-standards.md, Test cost). The wins end both ways: true solo and two-handed with Packleader defeated as stage 3 ends (the hunt), and with stage 4B defeated, after Breakfast and after Luncheon. The losses are each
// way the cards print (a Chicken leaves play on stage 1B and on stage 2B, Night in play on stage 1B) and the two ways of every scenario (threat 50, every hero destroyed). The scenario has no Nightmare deck.
export const SUNDOWN_GOLDENS: readonly SundownGolden[] = [
  { name: "solo win: Packleader defeated", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won", policy: { hunt: true } },
  { name: "two-handed win: Packleader defeated, after Second Breakfast", seatCount: 2, seed: 4, difficulty: "Normal", decks: "strong", outcome: "won", policy: { depart: "secondBreakfast", hunt: true } },
  { name: "solo win: stage 4", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: stage 4, after Luncheon", seatCount: 2, seed: 8, difficulty: "Normal", decks: "strong", outcome: "won", policy: { depart: "luncheon" } },
  { name: "solo loss: a Chicken on stage 2", seatCount: 1, seed: 8, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "A Chicken left play" },
  { name: "two-handed loss: a Chicken on stage 1", seatCount: 2, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", policy: { depart: "secondBreakfast" }, lossReason: "A Chicken left play" },
  { name: "solo loss: Night", seatCount: 1, seed: 5, difficulty: "Normal", decks: "weak", outcome: "lost", policy: { depart: "secondBreakfast" }, lossReason: "Night is in play" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 14, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero destroyed", seatCount: 2, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<SundownDecks, SundownPolicy>({
  campaign: cycle,
  scenario: sundown,
  stats: HERO_STATS,
  codes: [...sundown.cards.map((card) => card.code)],
  intent: sundownIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: SundownGolden, ctx: ReduceContext): SundownGame => game.playGolden(golden, ctx);
