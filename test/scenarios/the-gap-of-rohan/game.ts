import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { HERO_STATS, STRONG_HEROES, standaloneGame, type HeroStats, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, attackEach, chooseOption, declineAttack, defendFirst, engageUpTo, policyIntent, travelFewestQuestPoints, triggerActions, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";
import { allyCard } from "../../harness/scene-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const rohan = loadAnyScenario("the-gap-of-rohan");

// Test helper. A whole standalone game of The Gap of Rohan, true solo or two-handed, on a policy of its own. There is no campaign: no checklist, no log, no earlier part, no Resolution. The heroes are big numbers
// and the decks hold free stand-in allies, so the outcome depends on the engine, the seed and the encounter deck, not on the player cards' play. The players race Gálmód's time counters: the Snowbanks take every placement of
// quest progress (one copy a placement), so the players clear them first, with the Quest Action of Snowbank (a ready hero exhausts and places its printed Attack on the copy) and with the attacks on the Escort (its damage becomes
// progress on the staged copies); then the quest fills stage 4B to 6 progress and the heroes destroy the Escort. Frostbite exhausts allies before heroes, so the heroes stay ready for the quest and the attacks. One hero quests
// (a second when the staging area's threat is more than 18), the heroes beyond the last one use the Quest Action while a Snowbank is staged, every ready character attacks the Escort together, and any other enemy is engaged and attacked
// by one character.
export const ROHAN_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "mixed": the same heroes with real cards in the deck beside the stand-in allies; "weak": heroes of starting threat 14 that cannot quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type RohanDecks = "strong" | "mixed" | "weak" | "brittle";

// The stand-in allies of the decks: copies of one free ally of 2 attack, 2 defense and 4 hit points (no willpower: the heroes quest). They are what Frostbite exhausts in place of a hero.
export const ALLY = "ally1";
const ALLY_CARD = allyCard(ALLY, 0, { willpower: 0, attack: 2, defense: 2, health: 4 });
const seats = (seatCount: 1 | 2, deck: readonly string[]): LoadoutSeat[] => {
  const first = { heroes: STRONG_HEROES.slice(0, 3), deck: [...deck] };
  return seatCount === 1 ? [first] : [first, { heroes: STRONG_HEROES.slice(3, 6), deck: [...deck] }];
};
export const rohanLoadout = (seatCount: 1 | 2): LoadoutSeat[] => seats(seatCount, Array.from({ length: 30 }, () => ALLY));

// The "mixed" decks hold real cards: 22 cards of the Learn to Play's tactics deck (three each of Veteran Axehand, Gondorian Spearman, Horseback Archer, Beorn, Blade Mastery, Rain of Arrows and Feint, and one Quick Strike), three
// Archet Alekeeper of this pack and 25 stand-in allies. The stand-in heroes are tactics heroes, so they pay for the tactics cards. With a real card in the deck the policy plays every card it can pay for and uses every Action it is offered.
const REAL_MARK = "01028";
export const REAL_CARDS = [...["01028", "01029", "01030", "01031", "01032", "01033", "01034"].flatMap((code) => [code, code, code]), "01035", "303083", "303083", "303083"];
export const mixedLoadout = (seatCount: 1 | 2): LoadoutSeat[] => seats(seatCount, [...REAL_CARDS, ...Array.from({ length: 25 }, () => ALLY)]);
const loadoutOf = (decks: RohanDecks, seatCount: 1 | 2): LoadoutSeat[] => (decks === "mixed" ? mixedLoadout(seatCount) : rohanLoadout(seatCount));

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function rohanWorld(decks: RohanDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  return world;
}
export const rohanStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty, decks: RohanDecks = "strong") => game.start(seatCount, seed, difficulty, loadoutOf(decks, seatCount));

export type RohanPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
  // The players engage no enemy, so every Dunlending Rearguard stays in the staging area to remove time counters.
  engage: boolean;
  // Nobody defends: the least damaged hero takes each attack (the heroes of the "brittle" decks die to it).
  defend: boolean;
};
export const DEFAULT_POLICY: RohanPolicy = { choose: "first", engage: true, defend: true };

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const ESCORT = "303085";
const SNOWBANK = "303088";
const QUEST_ACTION = "303088:action:1";

// Frostbite (303097 to 303100:B:1): each player chooses the characters to exhaust. The players give the ready allies first, so the heroes stay ready.
const frostbite = (state: ScenarioState, options: readonly string[]): string | undefined => options.find((id) => state.cards[id] != null && !state.cards[id]!.exhausted && !state.seats.some((seat) => seat.heroes.includes(id)));

const isHero = (state: ScenarioState, id: string): boolean => state.seats[state.activeSeat]?.heroes.includes(id) ?? false;
const readyHeroes = (state: ScenarioState, ctx: ReduceContext): string[] => legalTargets(state, { type: "Commit" }, ctx).filter((id) => isHero(state, id));
const snowbanksStaged = (state: ScenarioState): number => state.staging.filter((id) => codeOf(state, id) === SNOWBANK).length;
const committed = (state: ScenarioState): boolean => Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat);

// The quest commit: the first ready hero quests (a second when the staging area's threat is more than 18); the others stay ready to use the Quest Action, to attack and to defend.
const questers: Rule = (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || committed(state)) return null;
  const ready = readyHeroes(state, ctx);
  const threat = state.staging.reduce((sum, id) => sum + (ctx.cards.get(codeOf(state, id))?.threat ?? 0), 0);
  return ready.length > 0 ? { type: "Commit", cardIds: ready.slice(0, threat > 18 ? 2 : 1) } : null;
};

// Snowbank's Quest Action (303088:A:2) before the quest commit: while a copy is staged and the seat holds more than one ready hero, a hero places its printed Attack on a copy. The last ready hero quests.
const snowbankAction: Rule = (state, ctx, memory) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || committed(state) || snowbanksStaged(state) === 0) return null;
  return readyHeroes(state, ctx).length > 1 ? triggerActions([QUEST_ACTION])(state, ctx, memory) : null;
};

// The Escort is attacked by every ready character together, the first thing of the window; any other enemy by one character.
const escortFirst: Rule = (state, ctx, memory) => attackAllTogether((s, id) => (codeOf(s, id) === ESCORT ? 0 : 1))(state, ctx, memory);

const rules = (policy: RohanPolicy): Policy => [
  chooseOption(frostbite, policy.choose),
  snowbankAction,
  questers,
  travelFewestQuestPoints(),
  ...(policy.engage ? [engageUpTo(10)] : []),
  escortFirst,
  attackEach({ once: true }),
  declineAttack(),
  ...(policy.defend ? [defendFirst()] : [undefendedLeastDamaged()]),
];

// Every intent is one the reducer listed. The allies are played at each planning pass (the options' `play`).
export function rohanIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: RohanPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), { ...ROHAN_POLICY, play: Object.values(state.cards).some((card) => card.code === ALLY), act: Object.values(state.cards).some((card) => card.code === REAL_MARK) }, state, ctx, memory);
}

export type RohanGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-gap-of-rohan/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type RohanGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: RohanDecks; outcome: "won" | "lost"; policy?: Partial<RohanPolicy>; lossReason?: string; rearguard?: true; threat?: true };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost). The wins: true solo with three Snowbanks staged as the Escort is attacked; true solo with real cards in the deck; two-handed on Normal; two-handed on Easy.
// The losses, one for each way to lose: the last time counter removed by the refresh phase, by a Dunlending Rearguard in the staging area, every seat out on threat 50, and every hero dead (two-handed).
export const ROHAN_GOLDENS: readonly RohanGolden[] = [
  { name: "solo win: the Escort destroyed with three Snowbanks cleared first", seatCount: 1, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win: real cards", seatCount: 1, seed: 10, difficulty: "Normal", decks: "mixed", outcome: "won" },
  { name: "two-handed win: Snowbanks split between the seats", seatCount: 2, seed: 10, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win on Easy", seatCount: 2, seed: 7, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "solo loss: the refresh phase takes the last time counter", seatCount: 1, seed: 8, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "The last time counter left Gálmód" },
  { name: "solo loss: a Dunlending Rearguard takes the last time counter", seatCount: 1, seed: 12, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "The last time counter left Gálmód", rearguard: true },
  { name: "solo loss: threat 50", seatCount: 1, seed: 3, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain", threat: true },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 2, difficulty: "Normal", decks: "brittle", outcome: "lost", policy: { defend: false }, lossReason: "No seats remain" },
];

// "weak": stand-in heroes that start at threat 14 and cannot quest, so the players are out on threat 50 within two rounds.
const WEAK_HEROES: HeroStats = { ...HERO_STATS.weak, threat: 14 };

const game = standaloneGame<RohanDecks, RohanPolicy>({
  campaign: cycle,
  scenario: rohan,
  stats: { strong: HERO_STATS.strong, mixed: HERO_STATS.strong, weak: WEAK_HEROES, brittle: HERO_STATS.brittle },
  codes: [...rohan.cards.map((card) => card.code), ...REAL_CARDS],
  intent: rohanIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
  });

export const playGolden = (golden: RohanGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): RohanGame => game.playGolden(golden, ctx, { trail: options.trail, loadout: loadoutOf(golden.decks, golden.seatCount) });
