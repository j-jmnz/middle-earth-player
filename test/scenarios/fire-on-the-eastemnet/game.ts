import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { characters } from "../../../src/rules/combat/combat.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { HERO_STATS, STRONG_HEROES, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, attackEach, chooseOption, declineAttack, defendFirst, engageUpTo, policyIntent, travelFewestQuestPoints, triggerActions, type Policy, type Rule } from "../../harness/policy-kit.ts";
import { allyCard } from "../../harness/scene-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const eastemnet = loadAnyScenario("fire-on-the-eastemnet");

// Test helper. A whole standalone game of Fire on the Eastemnet, true solo or two-handed, on a policy of its own. There is no campaign: no checklist, no log, no earlier part, no Resolution. The heroes are big numbers
// and the decks hold allies, so the outcome depends on the engine, the seed and the encounter deck, not on the player cards' play. The players keep the steeds free: they engage every enemy and defeat it (a defeated enemy sends
// its steeds back to Wild Steeds), answer each either-or choice with the option that moves no steed to Captured Steeds (raise the threat by 2 to keep Pillaged Stables' steed, take the attack, the damage or the exhaust), travel
// to every location (an explored one sends its steeds to Wild Steeds; Shores of Anduin last, its Response returns steeds from Captured Steeds), and use Shores of Anduin's Response each time it is offered. One character attacks
// each enemy, except Orc Battalion (it takes no combat damage from fewer than 3 attackers) and Morgahk (defense 4, 8 hit points), which every ready character attacks together. The first ready hero of a seat quests (a second one when the
// staging area's threat is more than 18); the others stay ready to attack and defend, an ally defends before a hero does.
export const EASTEMNET_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "allied": big-number heroes and a stand-in ally deck, which wins; "mixed": the same heroes with real cards in the deck beside the stand-in allies; "fragile": "allied" with a second seat whose heroes start at threat 51, so that seat is eliminated
// as the first quest resolves and the first seat plays on.
export type EastemnetDecks = "allied" | "mixed" | "fragile";

// The "allied" decks stand in for an ally deck: copies of one free ally of 2 attack, 2 defense and 4 hit points (no willpower: the heroes quest). Orc Battalion needs three attackers and Morgahk more attack than his defense, so the allies join the heroes.
export const ALLY = "ally1";
const ALLY_CARD = allyCard(ALLY, 0, { willpower: 0, attack: 2, defense: 2, health: 4 });
const seats = (seatCount: 1 | 2, deck: readonly string[]): LoadoutSeat[] => {
  const first = { heroes: STRONG_HEROES.slice(0, 3), deck: [...deck] };
  return seatCount === 1 ? [first] : [first, { heroes: STRONG_HEROES.slice(3, 6), deck: [...deck] }];
};
export const alliedLoadout = (seatCount: 1 | 2): LoadoutSeat[] => seats(seatCount, Array.from({ length: 30 }, () => ALLY));

// The "mixed" decks hold real cards: 22 cards of the Learn to Play's tactics deck (three each of Veteran Axehand, Gondorian Spearman, Horseback Archer, Beorn, Blade Mastery, Rain of Arrows and Feint, and one Quick Strike), this pack's Grip,
// Fang and Wolf, and 25 stand-in allies. The stand-in heroes are tactics heroes, so they pay for the tactics cards. With a real card in the deck the policy plays every card it can pay for and uses every Action it is offered.
const REAL_MARK = "01028";
export const REAL_CARDS = ["01028", "01029", "01030", "01031", "01032", "01033", "01034"].flatMap((code) => [code, code, code]).concat(["01035", "302045", "302046", "302047"]);
export const mixedLoadout = (seatCount: 1 | 2): LoadoutSeat[] => seats(seatCount, [...REAL_CARDS, ...Array.from({ length: 25 }, () => ALLY)]);
const loadoutOf = (decks: EastemnetDecks, seatCount: 1 | 2): LoadoutSeat[] => (decks === "mixed" ? mixedLoadout(seatCount) : alliedLoadout(seatCount));

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function eastemnetWorld(decks: EastemnetDecks = "allied") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  if (decks === "fragile") for (const code of STRONG_HEROES.slice(3)) world.cards.set(code, { ...world.cards.get(code)!, threat: 17 });
  return world;
}
export const eastemnetStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty, decks: EastemnetDecks = "allied") => game.start(seatCount, seed, difficulty, loadoutOf(decks, seatCount));

export type EastemnetPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: EastemnetPolicy = { choose: "first" };

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const MORGAHK = "302054";
const ORC_BATTALION = "300041";

// The either-or choices (src/play/words/asks/fire-on-the-eastemnet.ts): the option that leaves the steeds where they are, in this order: cancel Pillaged Stables' capture (threat +2), the Beastmaster's attack, the Orc Lookout's safe shadow,
// the damage of Cracking Horse Whip, the exhaust of Exhausted Pursuit, Expanded Search's attack bonus. Any other choice takes the policy's first or last option.
const KEEP = ["cancel", "attack", "safe", "damage", "exhaust"];
const keepSteeds = (_state: ScenarioState, options: readonly string[]): string | undefined => KEEP.find((id) => options.includes(id));

// One character attacks each enemy, but Orc Battalion (with three characters ready) and Morgahk are attacked by every ready character together.
const TOGETHER = [ORC_BATTALION, MORGAHK];
const rank = (state: ScenarioState, id: string) => (TOGETHER.includes(codeOf(state, id)) ? 1 : 0);
const engaged = (state: ScenarioState, code: string) => Object.values(state.cards).some((card) => card.code === code && card.zone === "engaged");
const attackTogether: Rule = (state, ctx, memory) => {
  if (state.window?.kind !== "playerAttack") return null;
  const ready = characters(state, state.activeSeat, ctx.cards).filter((id) => legalTargets(state, { type: "DeclareAttackers", cardId: id }, ctx).length > 0);
  const target = engaged(state, MORGAHK) ? MORGAHK : engaged(state, ORC_BATTALION) && ready.length >= 3 ? ORC_BATTALION : null;
  return target ? attackAllTogether((_state, id) => (codeOf(state, id) === target ? 0 : 1))(state, ctx, memory) : null;
};

// The quest commit: the first ready hero quests (the second joins when the staging area's threat is more than 18); the others stay ready to attack and defend.
const questers: Rule = (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass") return null;
  if (Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return null;
  const ready = legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.cards[id]?.zone === "heroes");
  const threat = state.staging.reduce((sum, id) => sum + (ctx.cards.get(codeOf(state, id))?.threat ?? 0), 0);
  return ready.length > 0 ? { type: "Commit", cardIds: ready.slice(0, threat > 18 ? 2 : 1) } : null;
};

const rules = (policy: EastemnetPolicy): Policy => [
  chooseOption(keepSteeds, policy.choose),
  triggerActions(["302055:response:1"]),
  questers,
  travelFewestQuestPoints(),
  engageUpTo(10),
  attackTogether,
  attackEach({ once: true, rank }),
  declineAttack(),
  defendFirst(),
];

// Every intent is one the reducer listed. The allied decks play the ally in hand at each planning pass (the options' `play`); a deck with a real card also uses every Action.
export function eastemnetIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: EastemnetPolicy = DEFAULT_POLICY): PlayerIntent {
  const cards = Object.values(state.cards);
  return policyIntent(rules(policy), { ...EASTEMNET_POLICY, play: cards.some((card) => card.code === ALLY), act: cards.some((card) => card.code === REAL_MARK) }, state, ctx, memory);
}

export type EastemnetGame = PlayedGame;

// The goldens (src/campaign/scenarios/fire-on-the-eastemnet/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card. `shores`: the game uses Shores of Anduin's Response; `eliminated`: the second seat is eliminated
// before Relentless Forces is revealed.
export type EastemnetGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: EastemnetDecks; outcome: "won" | "lost"; policy?: Partial<EastemnetPolicy>; lossReason?: string; shores?: true; eliminated?: true };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost). The wins: true solo with real cards in the deck, which explores Shores of Anduin and uses its Response; two-handed on Normal; two-handed on Normal with the second
// seat eliminated (the stages' "3 Per Player" steeds count one player); two-handed on Easy with real cards. The losses, one for each way to lose: Wild Steeds empty at the end of a round, Morgahk destroyed with Captured Steeds holding as many as Wild Steeds,
// and every seat eliminated (two-handed).
export const EASTEMNET_GOLDENS: readonly EastemnetGolden[] = [
  { name: "solo win: real cards, Shores of Anduin explored and its Response used", seatCount: 1, seed: 4, difficulty: "Normal", decks: "mixed", outcome: "won", shores: true },
  { name: "two-handed win: Morgahk destroyed with Wild Steeds ahead", seatCount: 2, seed: 11, difficulty: "Normal", decks: "allied", outcome: "won" },
  { name: "two-handed win: the second player eliminated, Per Player counts one", seatCount: 2, seed: 145, difficulty: "Normal", decks: "fragile", outcome: "won", shores: true, eliminated: true },
  { name: "two-handed win on Easy: real cards", seatCount: 2, seed: 10, difficulty: "Easy", decks: "mixed", outcome: "won" },
  { name: "solo loss: no steeds ran free", seatCount: 1, seed: 9, difficulty: "Normal", decks: "allied", outcome: "lost", lossReason: "No steeds ran free" },
  { name: "solo loss: Morgahk destroyed with as many steeds captured as free", seatCount: 1, seed: 23, difficulty: "Normal", decks: "allied", outcome: "lost", lossReason: "Morgahk fell with as many steeds captured as free" },
  { name: "two-handed loss: no seats remain", seatCount: 2, seed: 30, difficulty: "Normal", decks: "allied", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<EastemnetDecks, EastemnetPolicy>({
  campaign: cycle,
  scenario: eastemnet,
  stats: { allied: HERO_STATS.strong, mixed: HERO_STATS.strong, fragile: HERO_STATS.strong },
  codes: [...eastemnet.cards.map((card) => card.code), ...REAL_CARDS],
  intent: eastemnetIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: EastemnetGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): EastemnetGame => game.playGolden(golden, ctx, { trail: options.trail, loadout: loadoutOf(golden.decks, golden.seatCount) });
