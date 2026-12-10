import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import { HERO_STATS, STRONG_HEROES, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, attackEach, chooseFirstOrLast, declineAttack, engageUpTo, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";
import { allyCard } from "../../harness/scene-kit.ts";
import { allReachable, connectedTo, swapCells } from "../../../src/rules/families/eorl/caves/map.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const glittering = loadAnyScenario("the-glittering-caves");

// Test helper. A whole standalone game of The Glittering Caves played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players pass every swap of the Setup, quest with
// every hero (the progress goes to the cave the team stands on), and move together over the connected caves: the Travel Action of the stage (4 progress from the cave, then the next cave of the shortest way) toward the nearest cave
// with a clue, the Travel Action of that cave to search it. Once the stage holds one undamaged cave they walk to it, search it with every player there (the Horn), and attack Helm in the combat phase until he is destroyed.
export const GLITTERING_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type GlitteringDecks = "strong" | "weak" | "brittle";

// The stand-in allies of the decks: copies of one free ally of 2 attack, 2 defense and 4 hit points (no willpower: the heroes quest). Fork's Travel Action discards the ally or attachment with the highest printed cost,
// so a deck with an ally in play is what lets the players search it.
export const ALLY = "ally1";
const ALLY_CARD = allyCard(ALLY, 0, { willpower: 0, attack: 2, defense: 2, health: 4 });
export const glitteringLoadout = (seatCount: 1 | 2): LoadoutSeat[] => {
  const seat = (heroes: readonly string[]) => ({ heroes: [...heroes], deck: Array.from({ length: 30 }, () => ALLY) });
  return seatCount === 1 ? [seat(STRONG_HEROES.slice(0, 3))] : [seat(STRONG_HEROES.slice(0, 3)), seat(STRONG_HEROES.slice(3, 6))];
};

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function glitteringWorld(decks: GlitteringDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  return world;
}
export const glitteringStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty, glitteringLoadout(seatCount));

export type GlitteringPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
  // Nobody defends: the least damaged hero takes each attack (the heroes of the "brittle" decks die to it).
  defend: boolean;
};
export const DEFAULT_POLICY: GlitteringPolicy = { choose: "first", defend: true };

const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";
const HELM = "304112";
const LOCKED_DOOR = "304137";

// The map as the policy reads it: the clue cards under each cave, the paths and the shortest way.
const cluesUnder = (state: ScenarioState, cave: string): number => Object.values(state.cards).filter((card) => card.zone === "under" && card.host === cave).length;
const linked = (state: ScenarioState, ctx: ReduceContext, id: string): string[] => connectedTo(state, ctx.cards, id);
function walkFrom(state: ScenarioState, ctx: ReduceContext, from: string): Map<string, number> {
  const seen = new Map<string, number>([[from, 0]]);
  const queue = [from];
  for (const id of queue) for (const next of linked(state, ctx, id)) if (!seen.has(next)) { seen.set(next, seen.get(id)! + 1); queue.push(next); }
  return seen;
}
// The cave the team walks to: the nearest cave with a clue under it (the Horn included), else none.
function goal(state: ScenarioState, ctx: ReduceContext, from: string): string | null {
  const reach = walkFrom(state, ctx, from);
  const caves = (state.caves?.cells ?? []).filter((id) => cluesUnder(state, id) > 0 && reach.has(id));
  return caves.sort((left, right) => reach.get(left)! - reach.get(right)! || left.localeCompare(right))[0] ?? null;
}
const seatCave = (state: ScenarioState, seat: number): string | null => state.caves?.at[seat] ?? null;
const inCaves = (state: ScenarioState): boolean => state.caves != null && state.caves.setup == null;

// The Setup swaps (alep.caves-map-setup): the player swaps two adjacent caves while the shortest list of swaps that connects every cave to the top left one is not empty (at most MOST_SWAPS long), and passes once the map connects
// or no such list exists (the map is dealt again at the cost of 1 threat). The shortest list is found by trying every swap of the options the window lists.
const MOST_SWAPS = 3;
function swapPlan(state: ScenarioState, ctx: ReduceContext, pairs: readonly (readonly [string, string])[], depth: number): readonly [string, string] | "done" | null {
  const caves = state.caves;
  if (!caves) return null;
  if (allReachable(state, ctx.cards)) return "done";
  if (depth === 0) return null;
  for (const [left, right] of pairs) {
    const next = { ...state, caves: swapCells(caves, left, right) };
    if (swapPlan(next, ctx, pairs, depth - 1) != null) return [left, right];
  }
  return null;
}
const mapSwaps: Rule = (state, ctx) => {
  if (state.window?.kind !== "choose" || !state.window.options.includes("pass")) return null;
  const pairs = state.window.options.filter((option) => option.startsWith("swap:")).map((option) => option.split(":").slice(1) as [string, string]);
  for (let depth = 0; depth <= MOST_SWAPS; depth += 1) {
    const found = swapPlan(state, ctx, pairs, depth);
    if (found === "done") return { type: "Choose", optionId: "pass" };
    if (found) return { type: "Choose", optionId: `swap:${found[0]}:${found[1]}` };
  }
  return { type: "Choose", optionId: "pass" };
};

// The progress of the quest and the destination of a move go toward the goal: a question whose options are all caves.
const allCaves = (state: ScenarioState, options: readonly string[]): boolean => options.length > 0 && options.every((id) => state.caves?.cells.includes(id));
const toward: Rule = (state, ctx) => {
  if (state.window?.kind !== "choose" || !inCaves(state) || !allCaves(state, state.window.options)) return null;
  const here = seatCave(state, state.activeSeat) ?? seatCave(state, 0);
  if (here == null) return null;
  const options = state.window.options;
  if (state.phase === "Quest") return { type: "Choose", optionId: options.includes(here) ? here : options[0]! };
  const target = goal(state, ctx, here);
  if (target == null) return null;
  const reach = walkFrom(state, ctx, target);
  const best = [...options].sort((left, right) => (reach.get(left) ?? 99) - (reach.get(right) ?? 99))[0];
  return best == null ? null : { type: "Choose", optionId: best };
};

// Locked Door's Travel Action (304137:A:2) discards a card at random from the hand and wants the type and the sphere named: the hand is all stand-in allies (neutral), so the two names are always right.
const nameAlly: Rule = (state) => {
  if (state.window?.kind !== "choose") return null;
  const options = state.window.options;
  const named = options.includes("ally") ? "ally" : options.includes("neutral") && options.includes("tactics") ? "neutral" : null;
  return named ? { type: "Choose", optionId: named } : null;
};
// A question that lists heroes beside other characters (Tunnel's Forced discards characters until 6 remain): the players give up an ally, never a hero.
const spareHeroes: Rule = (state) => {
  if (state.window?.kind !== "choose") return null;
  const isHero = (id: string) => state.seats.some((seat) => seat.heroes.includes(id));
  const given = state.window.options.find((id) => state.cards[id] != null && !isHero(id));
  return state.window.options.some(isHero) && given != null ? { type: "Choose", optionId: given } : null;
};
// The players keep their hand at Locked Door (no ally is played at Planning): its Travel Action needs a card to discard.
const holdHand: Rule = (state) => (state.phase === "Planning" && state.window?.kind === "pass" && state.seats.some((_, seat) => codeOf(state, seatCave(state, seat)) === LOCKED_DOOR) ? { type: "Pass" } : null);

// The quest commit: the first ready hero of the seat quests (a second when the staging area's threat is more than 18), so the progress is split in few questions; allies stay home.
const questers: Rule = (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return null;
  const heroes = legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.seats[state.activeSeat]?.heroes.includes(id));
  const threat = state.staging.reduce((sum, id) => sum + (ctx.cards.get(codeOf(state, id))?.threat ?? 0), 0);
  return heroes.length > 0 ? { type: "Commit", cardIds: heroes.slice(0, threat > 18 ? 2 : 1) } : null;
};

// The Travel Actions: at the goal cave its own Travel Action (the search), elsewhere the stage's (the move). Every seat waits until the team is on one cave.
const walk: Rule = (state, ctx) => {
  if (state.window?.kind !== "frameAction" || state.phase !== "Travel" || !inCaves(state)) return null;
  const here = seatCave(state, state.activeSeat);
  if (here == null) return null;
  const offered = legalIntents(state, ctx).filter((intent) => intent.type === "Trigger");
  const target = goal(state, ctx, here);
  const stage = state.questStage ?? "";
  const search = offered.find((intent) => intent.type === "Trigger" && intent.cardId === here);
  const everyone = state.seats.every((seat, at) => seat.eliminated || seatCave(state, at) === here);
  if (target === here && search && (codeOf(state, state.questStage) !== "304143" || everyone)) return search;
  const step = offered.find((intent) => intent.type === "Trigger" && intent.cardId === stage);
  return target !== here && step ? step : null;
};

// A defense window: an ally defends when one may, else nobody does and the least damaged hero takes the attack, so the heroes stay ready to attack Helm.
const alliesDefend: Rule = (state, ctx) => {
  if (state.window?.kind !== "defense") return null;
  const ally = legalTargets(state, { type: "DeclareDefender" }, ctx).find((id) => !state.seats.some((seat) => seat.heroes.includes(id)));
  return ally ? { type: "DeclareDefender", defenderId: ally } : undefendedLeastDamaged()(state, ctx, new Set());
};

// The combat phase: Helm is attacked by every ready character together (he is the only enemy worth it), any other enemy by one.
const helmFirst: Rule = (state, ctx, memory) => attackAllTogether((s, id) => (codeOf(s, id) === HELM ? 0 : 1))(state, ctx, memory);

const rules = (policy: GlitteringPolicy): Policy => [
  mapSwaps,
  nameAlly,
  spareHeroes,
  toward,
  holdHand,
  questers,
  walk,
  engageUpTo(10),
  helmFirst,
  attackEach({ once: true }),
  declineAttack(),
  ...(policy.defend ? [alliesDefend] : [undefendedLeastDamaged()]),
  chooseFirstOrLast(policy.choose),
];

// Every intent is one the reducer listed.
export function glitteringIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: GlitteringPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), { ...GLITTERING_POLICY, play: Object.values(state.cards).some((card) => card.code === ALLY) }, state, ctx, memory);
}

// The saved decklists' answer (scripts/e2e/oaths-of-the-rohirrim/the-glittering-caves.ts): the same rules, with real cards in the decks played and their Actions used.
export function glitteringSavedIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>): PlayerIntent {
  return policyIntent(rules(DEFAULT_POLICY), { ...GLITTERING_POLICY, play: true, act: true }, state, ctx, memory);
}

export type GlitteringGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-glittering-caves/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type GlitteringGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: GlitteringDecks; outcome: "won" | "lost"; policy?: Partial<GlitteringPolicy>; lossReason?: string };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost). The wins: true solo on Normal, two-handed on Normal and true solo on Easy; each Setup swaps caves the way the policy plans and each win
// searches the clues, finds the Horn and destroys Helm with real attacks. The losses: every seat out on threat 50 (heroes too small to quest, so each quest raises threat) and every hero dead (two-handed).
export const GLITTERING_GOLDENS: readonly GlitteringGolden[] = [
  { name: "solo win: the clues searched, the Horn found and Helm destroyed", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: both players at the Horn's cave", seatCount: 2, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win on Easy", seatCount: 1, seed: 5, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 2, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", policy: { defend: false }, lossReason: "No seats remain" },
];

const game = standaloneGame<GlitteringDecks, GlitteringPolicy>({
  campaign: cycle,
  scenario: glittering,
  stats: HERO_STATS,
  codes: [...glittering.cards.map((card) => card.code)],
  intent: glitteringIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: GlitteringGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): GlitteringGame => game.playGolden(golden, ctx, { trail: options.trail, loadout: glitteringLoadout(golden.seatCount) });
