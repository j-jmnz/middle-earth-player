import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { legalTargets } from "../../../src/rules/engine/reduce.ts";
import { attackEach, chooseFirstOrLast, commitAllBut, engageUpTo, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const abroad = loadAnyScenario("the-nine-are-abroad");

// Test helper. A whole standalone game of The Nine are Abroad played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. Stage 1: the first player moves the group (its one free move of a round) to the nearest region a location lies on; the characters quest but two heroes of each seat, so the locations on the current region are
// explored and each one makes the group investigate rumors (the first Choose option: exhaust the ready character, then the first Rumor found), which put tokens on the regions until a third brings a Nazgûl. Enemies are engaged and
// destroyed one by one. Stage 2: the group moves to the region of the Witch-king, where the Found side of Shadows of Terror counts it as engaged, and the ready heroes attack it (5 damage per player a round, so some rounds) until no Nazgûl remains.
// The auto-player alone never moves, so it never reaches the Witch-king.
export const ABROAD_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type AbroadDecks = "strong" | "weak" | "brittle";

export const abroadLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const abroadWorld = (decks: AbroadDecks = "strong") => game.world(decks);
export const abroadStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type AbroadPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: AbroadPolicy = { choose: "first" };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with ABROAD_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
// The map is 3 columns wide: a region's place is its cell in `cells`, and the distance between two regions the steps between them.
const place = (state: ScenarioState, region: string): number => state.regions?.cells.indexOf(region) ?? -1;
const steps = (state: ScenarioState, from: string, to: string): number => {
  const [a, b] = [place(state, from), place(state, to)];
  return Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) + Math.abs((a % 3) - (b % 3));
};
const isNazgul = (state: ScenarioState, ctx: ReduceContext, id: string) => (ctx.cards.get(state.cards[id]?.code ?? "")?.traits ?? []).includes("Nazgûl");

// Travel (the first player's one free move of a round): stage 1 goes to the nearest region a location lies on, to explore it and investigate rumors; stage 2 goes to the region of the Witch-king. On the goal, or with no goal, the window is declined.
const travelToGoal = (): Rule => (state, ctx, memory) => {
  const regions = state.regions;
  if (state.window?.kind !== "travel" || !regions?.current) return null;
  const key = `moved:${state.round}`;
  if (memory.has(key)) return { type: "DeclineTravel" };
  const goals = Object.entries(regions.at).filter(([id]) => (state.stageCleared ? false : state.staging.includes(id) && (state.cards[state.questStage ?? ""]?.code === "501012" ? isNazgul(state, ctx, id) : ctx.cards.get(state.cards[id]?.code ?? "")?.type === "location")));
  if (goals.length === 0 || goals.some(([, region]) => region === regions.current)) return { type: "DeclineTravel" };
  const options = legalTargets(state, { type: "Travel" }, ctx);
  const best = options.map((id) => [id, Math.min(...goals.map(([, region]) => steps(state, id, region)))] as const).sort((left, right) => left[1] - right[1])[0];
  if (!best || best[1] >= Math.min(...goals.map(([, region]) => steps(state, regions.current!, region)))) return { type: "DeclineTravel" };
  memory.add(key);
  return { type: "Travel", locationId: best[0] };
};

const rules = (policy: AbroadPolicy): Policy => [chooseFirstOrLast(policy.choose), commitAllBut(2), travelToGoal(), engageUpTo(8), undefendedLeastDamaged(), attackEach({ once: true })];

// Every intent is one the reducer listed.
export function abroadIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: AbroadPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), ABROAD_POLICY, state, ctx, memory);
}

export type AbroadGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-nine-are-abroad/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type AbroadGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: AbroadDecks; outcome: "won" | "lost"; policy?: Partial<AbroadPolicy>; lossReason?: string };

// The games to pin (about 1100 intents in all, .claude/rules/code-standards.md, Test cost): wins true solo and two-handed on Normal and two-handed on Easy (the Setup's map and start region, the investigations, the third token and the first Nazgûl,
// stage 2 and the Witch-king defeated), and the ways to lose: every player's threat at 50 (heroes too small to quest) and every hero destroyed. There is no Nightmare deck.
export const ABROAD_GOLDENS: readonly AbroadGolden[] = [
  { name: "solo win", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 7, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win on Easy", seatCount: 2, seed: 8, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<AbroadDecks, AbroadPolicy>({
  campaign: cycle,
  scenario: abroad,
  stats: HERO_STATS,
  codes: [...abroad.cards.map((card) => card.code)],
  intent: abroadIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: AbroadGolden, ctx: ReduceContext): AbroadGame => game.playGolden(golden, ctx);
