import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, STRONG_HEROES, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { allyCard } from "../../harness/scene-kit.ts";
import { attackAllTogether, chooseOption, declineAttack, engageUpTo, policyIntent, travelFewestQuestPoints, triggerActions, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const plot = loadAnyScenario("the-aldburg-plot");

// Test helper. A whole standalone game of The Aldburg Plot, true solo or two-handed, on a policy of its own (the simple test player is eliminated by its threat before it gathers a second Clue). There is no campaign: no checklist, no log, no earlier part,
// no Resolution. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play.
// The players gather Clues: the first ready hero of a seat quests (a second one when the staging area's threat is more than 14), the others stay ready to attack. The first player makes a side quest the current quest each round (a side quest defeated adds the next
// Suspicious card; the Man with the Twisted Lip adds The Spy Master, Whisperer in the Darkness The Whisperer) and a Sudden Ambush is answered with the attack. The players travel to a Suspicious location (Garrison Barracks, The Horse's Tail, The Armoury, Great Mead Hall) first,
// engage every enemy, attack the Suspicious enemies (The Whisperer, The Spy Master, Ossian) first with every ready character together, defend with an ally when one is ready (an attack that must be defended takes the defender the engine lists; The Whisperer's
// attack, whose damage raises the threat, is defended by a hero when no ally is ready), else the attack falls on the least damaged hero. Stage 2B's Response (advance with 4 Clues) is taken at once.
export const PLOT_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes and no allies; "allied": the same heroes with a stand-in ally deck, which wins; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type PlotDecks = "strong" | "allied" | "weak" | "brittle";

// The "allied" decks stand in for a whole ally deck, as The Horse Lord's Ire's do: 30 copies of one free ally of 2 attack, 2 defense and 4 hit points (no willpower: the heroes quest). The allies defend, so the heroes stay ready to attack the Suspicious enemies and
// to quest; the other decks hold the free event.
export const ALLY = "ally1";
export const plotLoadout = fillerLoadout;
export function alliedLoadout(seatCount: 1 | 2): LoadoutSeat[] {
  const deck = Array.from({ length: 30 }, () => ALLY);
  const first = { heroes: STRONG_HEROES.slice(0, 3), deck };
  return seatCount === 1 ? [first] : [first, { heroes: STRONG_HEROES.slice(3, 6), deck }];
}
const ALLY_CARD = allyCard(ALLY, 0, { willpower: 0, attack: 2, defense: 2, health: 4 });

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function plotWorld(decks: PlotDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  return world;
}
export const plotStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type PlotPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: PlotPolicy = { choose: "first" };

// The Suspicious cards the players explore or defeat to gather Clues: the locations and the enemies.
const SUSPICIOUS_LOCATIONS = ["301022", "301023", "301024", "301025"];
const SUSPICIOUS_ENEMIES = ["301019", "301020", "301021"];
const WHISPERER = "301019";
const INFERNO = "301018";
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const rank = (state: ScenarioState, id: string) => (SUSPICIOUS_ENEMIES.includes(codeOf(state, id)) ? 0 : 1);

// A side quest is the current quest when the first player may choose (options "main" and the side quests); a Sudden Ambush is answered with the attack; any other choice takes the first option.
// While Spreading Inferno guards a location, The Prisoner in White (301013, "The players cannot travel to locations") is the side quest to defeat first, so the players can travel to the guard.
const PRISONER = "301013";
const FIRE_RISES = "301015";
const infernoGuarded = (state: ScenarioState): boolean => Object.values(state.cards).some((card) => card.guard === true && card.zone === "staging" && card.host != null && codeOf(state, card.host) === INFERNO && state.cards[card.host]?.face !== "B");
const wantedOption = (state: ScenarioState, options: readonly string[]) => {
  if (options.includes("attack")) return "attack";
  if (!options.includes("main")) return undefined;
  const sideQuests = options.filter((id) => id !== "main");
  const first = (code: string) => sideQuests.find((id) => codeOf(state, id) === code);
  return (infernoGuarded(state) ? first(PRISONER) : first(FIRE_RISES)) ?? sideQuests[0];
};
// Spreading Inferno's guard: while the Inferno shows side A it guards a location, and exploring that location flips it into a Clue. The players travel there first (the side quest that bars travel, The Prisoner in White, is made the current quest while the Inferno guards; A Fire Rises, whose defeat reveals the Inferno, first).
const travelToInfernoGuard: Rule = (state, ctx) => {
  if (state.window?.kind !== "travel") return null;
  const target = legalTargets(state, { type: "Travel" }, ctx).find((id) => {
    const host = state.cards[id]?.host;
    return state.cards[id]?.guard === true && host != null && codeOf(state, host) === INFERNO && state.cards[host]?.face !== "B";
  });
  return target ? { type: "Travel", locationId: target } : null;
};
const travelToSuspicious: Rule = (state, ctx) => {
  if (state.window?.kind !== "travel") return null;
  const target = legalTargets(state, { type: "Travel" }, ctx).find((id) => SUSPICIOUS_LOCATIONS.includes(codeOf(state, id)));
  return target ? { type: "Travel", locationId: target } : null;
};
// The quest commit: the first ready hero quests and the others stay ready to attack; a second joins when the staging area's threat is more than 14.
const questers: Rule = (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass") return null;
  if (Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return null;
  const ready = legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.cards[id]?.zone === "heroes");
  const threat = state.staging.reduce((sum, id) => sum + (ctx.cards.get(codeOf(state, id))?.threat ?? 0), 0);
  return ready.length > 0 ? { type: "Commit", cardIds: ready.slice(0, threat > 14 ? 2 : 1) } : null;
};
// A defense window: an attack that must be defended (Recreant Rider: the most damaged character, Sudden Ambush: the highest Willpower) takes the defender the engine lists; else a ready ally defends; else a hero defends The Whisperer (its damage raises the threat).
const defend: Rule = (state, ctx) => {
  if (state.window?.kind !== "defense" || !legalIntents(state, ctx).some((intent) => intent.type === "DeclareDefender")) return null;
  const defenders = legalTargets(state, { type: "DeclareDefender" }, ctx);
  const ally = defenders.find((id) => state.cards[id]?.zone !== "heroes");
  const forced = state.pendingAttack?.mustDefend ? defenders[0] : undefined;
  const hero = codeOf(state, state.pendingAttack?.enemyId ?? "") === WHISPERER ? defenders[0] : undefined;
  const pick = forced ?? ally ?? hero;
  return pick ? { type: "DeclareDefender", defenderId: pick } : null;
};
const rules = (policy: PlotPolicy): Policy => [
  chooseOption(wantedOption, policy.choose),
  triggerActions(["301036:response:1"]),
  questers,
  travelToInfernoGuard,
  travelToSuspicious,
  travelFewestQuestPoints(),
  engageUpTo(10, { rank }),
  attackAllTogether(rank),
  declineAttack(),
  defend,
  undefendedLeastDamaged(),
];

// Every intent is one the reducer listed. The allied decks play the ally in hand at each planning pass (the options' `play`).
export function plotIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: PlotPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), { ...PLOT_POLICY, play: Object.values(state.cards).some((card) => card.code === ALLY) }, state, ctx, memory);
}

export type PlotGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-aldburg-plot/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type PlotGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: PlotDecks; outcome: "won" | "lost"; policy?: Partial<PlotPolicy>; lossReason?: string; inferno?: true };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost): a true solo win, which also explores the location Spreading Inferno guards and flips it, and two wins two-handed (Normal and Easy), which gather Clues, win stage 2B at the end of a round and defeat stage 3B at the end of a round; the allied decks
// stand in for the allies that defend while the heroes quest and attack. The losses: every player's threat at 50 (heroes too small to quest, solo) and every hero dead (two-handed).
export const PLOT_GOLDENS: readonly PlotGolden[] = [
  { name: "solo win: Spreading Inferno flipped, Clues gathered, stage 3B defeated at the end of a round", seatCount: 1, seed: 1, difficulty: "Normal", decks: "allied", outcome: "won", inferno: true },
  { name: "two-handed win: Clues gathered, stage 3B defeated at the end of a round", seatCount: 2, seed: 2, difficulty: "Normal", decks: "allied", outcome: "won" },
  { name: "two-handed win on Easy", seatCount: 2, seed: 2, difficulty: "Easy", decks: "allied", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 4, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<PlotDecks, PlotPolicy>({
  campaign: cycle,
  scenario: plot,
  stats: { ...HERO_STATS, allied: HERO_STATS.strong },
  codes: [...plot.cards.map((card) => card.code)],
  intent: plotIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export function playGolden(golden: PlotGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): PlotGame {
  return game.playGolden(golden, ctx, { trail: options.trail, loadout: golden.decks === "allied" ? alliedLoadout(golden.seatCount) : undefined });
}
export const playPlot = (seatCount: 1 | 2, seed: number, difficulty: Difficulty, ctx: ReduceContext, options: { limit?: number; trail?: boolean; decks?: PlotDecks } = {}): PlotGame =>
  game.play(seatCount, seed, difficulty, ctx, { limit: options.limit, trail: options.trail, loadout: options.decks === "allied" ? alliedLoadout(seatCount) : undefined });
