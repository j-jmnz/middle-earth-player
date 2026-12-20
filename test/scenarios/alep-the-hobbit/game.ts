import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { legalIntents, legalTargets, reduce } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import { definePrinted } from "../../../src/rules/core/printed.ts";
import { HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackEach, chooseOption, commitAllBut, engageUpTo, policyIntent, travelFewestQuestPoints, type Rule, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const hobbit = loadAnyScenario("alep-the-hobbit");

// Test helper. A whole standalone game of The Hobbit played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. TODO: say how the players travel, engage and answer the choices this scenario asks.
export const HOBBIT_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: true, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type HobbitDecks = "strong" | "weak" | "brittle";

export const hobbitLoadout = (seatCount: 1 | 2): LoadoutSeat[] => {
  const deck = Array.from({ length: 30 }, () => ALLY);
  const first = { heroes: ["q1", "q2", "q3"], deck };
  return seatCount === 1 ? [first] : [first, { heroes: ["q4", "q5", "q6"], deck }];
};

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
// The stand-in heroes carry a title that holds every Riddle title's letters, so one of them spells any riddle (Riddles in the Dark, 503041:A:1) and the players pay no threat for it.
// A free ally the decks hold: the players put it into play at once, so they have characters beside the heroes to attack with and to take the exhausting shadows.
export const ALLY = "qa";
export const SPELLER = "Mountain Wind Dark Fish Time Teeth Eggses";
export async function hobbitWorld(decks: HobbitDecks = "strong") {
  const world = await game.world(decks);
  for (const code of ["q1", "q2", "q3", "q4", "q5", "q6"]) {
    const card = world.cards.get(code);
    if (card) world.cards.set(code, { ...card, name: SPELLER });
  }
  world.cards.set(ALLY, definePrinted({ code: ALLY, name: "Stand-in Ally", type: "ally", sphere: "neutral", cost: 0, willpower: 2, attack: 12, defense: 3, health: 100 }));
  return world;
}
export const hobbitStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type HobbitPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // How many Riddles in the Dark the players attempt in the first planning phase of the stage (3 is the least that does not lose).
  riddles: number;
};
export const DEFAULT_POLICY: HobbitPolicy = { choose: "first", riddles: 3 };

// The letters of a title as a multiset (accents folded, case and spaces ignored): the count of riddle 503041:A:1.
function letters(title: string): Map<string, number> {
  const count = new Map<string, number>();
  for (const letter of title.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "")) count.set(letter, (count.get(letter) ?? 0) + 1);
  return count;
}
const nameOf = (state: ScenarioState, ctx: ReduceContext, id: string): string => ctx.cards.get(state.cards[id]?.code ?? "")?.name ?? "";
const riddlesWon = (state: ScenarioState, ctx: ReduceContext): string[] => state.victory.filter((id) => ctx.cards.get(state.cards[id]?.code ?? "")?.traits.includes("Riddle"));

// Planning Action: attempt a riddle while the Riddle Deck holds a card and fewer than `most` Riddle cards are in the victory display (losing needs 2 or fewer at the end of planning).
const riddleAction = (most: number): Rule => (state, ctx, memory) => {
  if (state.mode !== "planning" || state.window?.kind !== "pass" || (state.piles?.riddleDeck?.length ?? 0) === 0 || riddlesWon(state, ctx).length >= most) return null;
  const found = legalIntents(state, ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "503041:action:1");
  if (found?.type !== "Trigger") return null;
  const trigger: PlayerIntent = { type: "Trigger", cardId: found.cardId, effectId: found.effectId };
  for (const key of [...memory]) if (key.startsWith("riddle-pick:")) memory.delete(key);
  return trigger;
};

// The spelling: each character whose title adds a letter the revealed card's title still lacks is exhausted, the best first; then Done. The stand-in heroes have no letters, Bilbo Baggins has some.
const riddleSpelling = (): Rule => (state, ctx, memory) => {
  if (state.mode !== "planning" || state.window?.kind !== "choose" || !state.window.options.includes("done")) return null;
  const options = state.window.options.filter((option) => option !== "done");
  const title = nameOf(state, ctx, riddlesWon(state, ctx).at(-1) ?? "");
  const missing = letters(title);
  for (const key of memory) if (key.startsWith("riddle-pick:")) for (const [letter, count] of letters(nameOf(state, ctx, key.slice("riddle-pick:".length)))) missing.set(letter, Math.max(0, (missing.get(letter) ?? 0) - count));
  const gain = (id: string): number => [...letters(nameOf(state, ctx, id))].reduce((sum, [letter, count]) => sum + Math.min(count, missing.get(letter) ?? 0), 0);
  const best = options.map((id) => [id, gain(id)] as const).sort((left, right) => right[1] - left[1])[0];
  if (best && best[1] > 0) {
    memory.add(`riddle-pick:${best[0]}`);
    return { type: "Choose", optionId: best[0] };
  }
  return { type: "Choose", optionId: "done" };
};

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with HOBBIT_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
// TODO: the scenario's own answers (where the players travel, who defends, which locations they explore) go in the list, before the auto-player's.
// The answers of the stages' Choose windows by option id: milling keeps every character in play, "skip" declines the optional objectives (Without a Hat, Two by Two).
const WANTED = ["mill", "skip", "doomed", "attack", "damage"];

// Barrels out of Bond (503005:A:1): every token one at a time; a hero needs 2 of them to stay, so the heroes the seat controls get 2 each (Bilbo Baggins is exempt), then each ally 1.
const barrels = (): Rule => (state) => {
  if (state.window?.kind !== "choose") return null;
  const { options } = state.window;
  const heroes = state.seats[state.activeSeat]?.heroes ?? [];
  if (heroes.length === 0 || !heroes.every((id) => options.includes(id)) || !options.every((id) => state.cards[id] != null)) return null;
  const held = (id: string): number => state.hobbit?.barrels[id] ?? 0;
  const bare = heroes.filter((id) => state.cards[id]?.code !== "503007" && held(id) < 2);
  const bareAlly = options.find((id) => state.cards[id]?.code === ALLY && held(id) < 1);
  return { type: "Choose", optionId: bare[0] ?? bareAlly ?? options[0] ?? "" };
};
const BILBO = "503007";
const BOLG = "503068";
const isBilbo = (state: ScenarioState, id: string): boolean => state.cards[id]?.code === BILBO;

// A defense window: nobody defends while an undefended hero is allowed (the heroes stay ready to attack), the least damaged first; a forced defender (the most damaged, the most poisoned) defends. Bilbo Baggins comes last (if he leaves play the players lose).
// Each candidate is tried with the reducer, since the legal list does not show the rules that force a defender.
const defend = (): Rule => (state, ctx) => {
  if (state.window?.kind !== "defense") return null;
  const damage = (id: string): number => state.cards[id]?.damage ?? 0;
  const byDamage = (ids: readonly string[]): string[] => [...ids].sort((left, right) => Number(isBilbo(state, left)) - Number(isBilbo(state, right)) || damage(left) - damage(right));
  const candidates: PlayerIntent[] = [
    ...byDamage(legalTargets(state, { type: "Undefended" }, ctx)).map((heroId): PlayerIntent => ({ type: "Undefended", heroId })),
    ...byDamage(legalTargets(state, { type: "DeclareDefender" }, ctx)).map((defenderId): PlayerIntent => ({ type: "DeclareDefender", defenderId })),
  ];
  return candidates.find((intent) => reduce(state, intent, ctx).ok) ?? null;
};

// The enemy attacked first: the lowest rank. Bolg is last, since he cannot be destroyed while an Army enemy is in play (503068:A:2).
// The Army enemies the players search from the Stage 6 pile come first.
const ARMY = ["503064", "503065"];
const rankEnemy = (state: ScenarioState, enemyId: string): number => (state.cards[enemyId]?.code === BOLG ? 2 : ARMY.includes(state.cards[enemyId]?.code ?? "") ? 0 : 1);

// Goblin Driver's shadow (503046:A:2) exhausts a character the player controls: Bilbo Baggins, who has no attack to lose.
const exhaustBilbo = (): Rule => (state) => {
  const top = state.stack.at(-1);
  if (state.window?.kind !== "choose" || top == null || state.cards[top.cardId ?? ""]?.code !== "503046") return null;
  const bilbo = state.window.options.find((id) => isBilbo(state, id));
  return bilbo ? { type: "Choose", optionId: bilbo } : null;
};

// The end-of-round cost of the last stage (503006:B:2): a hero is given up while two stay (the players keep their threat down), then threat.
const giveUpHero = (): Rule => (state) => {
  if (state.window?.kind !== "choose" || !state.window.options.includes("threat") || !state.window.options.includes("hero")) return null;
  const heroes = (state.seats[state.activeSeat]?.heroes ?? []).filter((id) => !isBilbo(state, id));
  return { type: "Choose", optionId: heroes.length > 2 ? "hero" : "threat" };
};

const rules = (policy: HobbitPolicy): Policy => [riddleAction(policy.riddles), riddleSpelling(), exhaustBilbo(), giveUpHero(), barrels(), chooseOption((_state, options) => WANTED.find((option) => options.includes(option)), policy.choose), commitAllBut(0, isBilbo), travelFewestQuestPoints(), engageUpTo(1, { rank: rankEnemy }), defend(), archeryLeastDamaged(isBilbo), attackEach({ once: true, may: (state, id) => !isBilbo(state, id), rank: (state, enemyId) => rankEnemy(state, enemyId) })];

// Every intent is one the reducer listed.
export function hobbitIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: HobbitPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), HOBBIT_POLICY, state, ctx, memory);
}

export type HobbitGame = PlayedGame;

// The goldens (src/campaign/scenarios/alep-the-hobbit/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type HobbitGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: HobbitDecks; outcome: "won" | "lost"; policy?: Partial<HobbitPolicy>; lossReason?: string };

// TODO: the games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost), a few wins (true solo and two-handed, Normal and Nightmare) and a few losses (each way the scenario can be lost), each on a fixed seed.
export const HOBBIT_GOLDENS: readonly HobbitGolden[] = [];

const game = standaloneGame<HobbitDecks, HobbitPolicy>({
  campaign: cycle,
  scenario: hobbit,
  stats: { ...HERO_STATS, strong: { ...HERO_STATS.strong, threat: 1, health: 1000 } },
  // TODO: the cards a game loads besides the scenario's piles and its Nightmare deck.
  codes: [...hobbit.cards.map((card) => card.code)],
  intent: hobbitIntent,
  policy: DEFAULT_POLICY,
  loadout: hobbitLoadout,
  limit: 6000,
});

export const playGolden = (golden: HobbitGolden, ctx: ReduceContext): HobbitGame => game.playGolden(golden, ctx);
