import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, chooseOption, commitUpTo, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const party = loadAnyScenario("pies-for-the-party");

// Test helper. A whole standalone game of Pies for the Party, true solo or two-handed, played by the scenario's own policy. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The policy keeps the Food: in stage 1B each seat quests with
// one hero and keeps the rest ready, every attack is defended (Westfarthing Rascals first, since its damage takes Food), every ready character attacks the enemy that costs Food, and a choice with another way out never takes Food.
export const PARTY_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack; "tense": strong, with a high starting threat.
export type PartyDecks = "strong" | "weak" | "brittle" | "tense";

export const partyLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const partyWorld = (decks: PartyDecks = "strong") => game.world(decks);
export const partyStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

// The policy has no variant: every golden is played the same way, and the stand-in deck and the seed give the outcome.
export type PartyPolicy = Record<never, never>;
export const DEFAULT_POLICY: PartyPolicy = {};

const RASCALS = "307051";
const HANKERING = "307059";
const BURGLAR = "307058";
const EAST_ROAD = "307050";
const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const codeOf = (state: ScenarioState, id: string): string | undefined => state.cards[id]?.code;
// The enemy the players deal with first: the ones whose attack or Forced takes Food.
const danger = (state: ScenarioState, id: string): number => [BURGLAR, HANKERING].indexOf(codeOf(state, id) ?? "") + 1 || 3;

// A Choose window takes the option that keeps the Food: East Road Toll's hero, a shadow's threat (below the elimination level), attachment or exhaust.
const keepFood = chooseOption((state, options) => {
  const threat = Math.max(...state.seats.map((seat) => seat.threat));
  return options.find((option) => option !== "food" && !(option === "threat" && threat >= 45));
});

// The order the engaged enemies attack in: the Rascals while a defender is sure to be ready.
const rascalsFirst: Rule = (state, ctx) => {
  if (state.window?.kind !== "chooseEnemy") return null;
  const enemies = legalTargets(state, { type: "ChooseEnemy" }, ctx);
  const enemyId = enemies.find((id) => codeOf(state, id) === RASCALS) ?? enemies[0];
  return enemyId ? { type: "ChooseEnemy", enemyId } : null;
};

// Only the attacks that take Food are defended (the Rascals' and Hankering Hobbit's); the others fall on a hero with health to spare, who then stays ready to attack. `memory` keeps nothing: the window says the attacker.
const guardFood: Rule = (state, ctx) => {
  if (state.window?.kind !== "defense") return null;
  const attacker = codeOf(state, state.pendingAttack?.enemyId ?? "");
  const defender = attacker === RASCALS || attacker === HANKERING ? (legalTargets(state, { type: "DeclareDefender" }, ctx)[0] ?? null) : null;
  return defender ? { type: "DeclareDefender", defenderId: defender } : undefendedLeastDamaged()(state, ctx, new Set());
};

// Travel to any location but The East Road while a Hungry enemy is engaged: its travel makes each one attack at once and takes the defenders.
const travel = travelFewestQuestPoints((state, id) => codeOf(state, id) !== EAST_ROAD || state.seats.every((seat) => seat.engaged.every((enemy) => codeOf(state, enemy) === RASCALS)));

// The quest: one hero of each seat, and only while stage 1 is faceup (stage 2 has no quest points).
const quest: Rule = (state, ctx, memory) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass") return null;
  if (stageOf(state) !== "307097") return { type: "Pass" };
  return commitUpTo(1)(state, ctx, memory) ?? { type: "Pass" };
};

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with PARTY_POLICY. The attackers go to the Food-costing enemy first and the Rascals, who cannot be destroyed, last.
const RULES: Policy = [
  keepFood,
  quest,
  rascalsFirst,
  guardFood,
  attackAllTogether((state, id) => (codeOf(state, id) === RASCALS ? 9 : danger(state, id))),
  engageUpTo(2, { allow: (state, id) => codeOf(state, id) !== RASCALS }),
  travel,
];

// Every intent is one the reducer listed.
export function partyIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>): PlayerIntent {
  return policyIntent(RULES, PARTY_POLICY, state, ctx, memory);
}

export type PartyGame = PlayedGame;

// The goldens (src/campaign/scenarios/pies-for-the-party/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card. `lossReason` is the engine's; `way` says which printed way to lose the game took.
export type PartyGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: PartyDecks; outcome: "won" | "lost"; policy?: Partial<PartyPolicy>; lossReason?: string; way?: "lastToken" | "bakery" | "threat" | "heroes" };

// The games (under 600 intents in all, .claude/rules/code-standards.md, Test cost): a win true solo and two-handed, both held to the end of stage 2B, and a loss for each way to lose: the last Food token in stage 1 (the controller is
// eliminated), a token discarded in stage 2B, threat 50 and every hero destroyed; the two-handed loss takes both players, one by their last Food token and one by their last hero. The scenario has no Nightmare deck.
const NO_SEATS = "No seats remain";
export const PARTY_GOLDENS: readonly PartyGolden[] = [
  { name: "solo win: the Bakery held", seatCount: 1, seed: 9, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: the Bakery held", seatCount: 2, seed: 27, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo loss: the last Food token", seatCount: 1, seed: 7, difficulty: "Normal", decks: "strong", outcome: "lost", way: "lastToken", lossReason: NO_SEATS },
  { name: "solo loss: a Food token in the Bakery", seatCount: 1, seed: 3, difficulty: "Normal", decks: "strong", outcome: "lost", way: "bakery", lossReason: "A token was discarded from a Food objective" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "tense", outcome: "lost", way: "threat", lossReason: NO_SEATS },
  { name: "solo loss: every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", way: "heroes", lossReason: NO_SEATS },
  { name: "two-handed loss: a last hero and a last Food token", seatCount: 2, seed: 32, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: NO_SEATS },
];

const game = standaloneGame<PartyDecks, PartyPolicy>({
  campaign: cycle,
  scenario: party,
  stats: HERO_STATS,
  codes: [...party.cards.map((card) => card.code)],
  intent: partyIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: PartyGolden, ctx: ReduceContext): PartyGame => game.playGolden(golden, ctx);
