import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, playToEnd, STRONG_HEROES, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { definePrinted } from "../../../src/rules/core/printed.ts";
import type { LoadoutSeat } from "../../../src/campaign/loadout.ts";
import { attackAllTogether, attackEach, passCommitWhile, chooseFirstOrLast, chooseOption, commitAllBut, declineAttack, declineTravel, defendFirst, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const ire = loadAnyScenario("the-horse-lords-ire");

// Test helper. A whole standalone game of The Horse Lord's Ire played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players free the Mounts first: they commit one hero to the quest and keep the others ready, travel to the location that guards a Mount (or the one with the fewest quest points), engage the enemy that guards a Mount first and Orc Battalion last, attack one enemy each, and never choose to attach a Mount to an enemy. On stage 3 nobody quests or travels (it has no quest points, and a vast travel exhausts a hero) and every ready character defends, so a shadow that offers "attach a Mount or discard the defender" has its second option; a choice takes the first option that is not an attach. Only Saddle-slasher's shadow (300076:A:2) forces the attach on an undefended attack; Rein-ripper's Forced effect offers the attach to cancel its two extra shadow cards, and Thirst for Horse Blood has no shadow effect. The allied decks hold a stand-in ally to defend with.
export const IRE_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes with no allies; "allied": the same heroes with an ally deck, which can win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type IreDecks = "strong" | "allied" | "weak" | "brittle";

// The "allied" decks hold a stand-in ally (cost 0, the strong heroes' numbers, no willpower) 30 times: stage 3B has an attack to defend for each enemy and its shadow cards, and three heroes cannot defend them all and still attack Orc Battalion with 3 characters.
// The other decks hold the free event, so the losses stay cheap.
export const ALLY = "ally1";
export const ireLoadout = fillerLoadout;
export function alliedLoadout(seatCount: 1 | 2): LoadoutSeat[] {
  const deck = Array.from({ length: 30 }, () => ALLY);
  const first = { heroes: STRONG_HEROES.slice(0, 3), deck };
  return seatCount === 1 ? [first] : [first, { heroes: STRONG_HEROES.slice(3, 6), deck }];
}
const ALLY_CARD = definePrinted({ code: ALLY, name: "Rohan Rider", type: "ally", sphere: "neutral", cost: 0, willpower: 0, attack: HERO_STATS.strong.attack, defense: HERO_STATS.strong.defense, health: HERO_STATS.strong.health });

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export async function ireWorld(decks: IreDecks = "strong") {
  const world = await game.world(decks);
  world.cards.set(ALLY, ALLY_CARD);
  return world;
}
export const ireStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty, decks: IreDecks = "strong") => game.start(seatCount, seed, difficulty, decks === "allied" ? alliedLoadout(seatCount) : undefined);

export type IrePolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // Heroes kept out of the quest (the last ones of the seat).
  keepHome: number;
  // Whether a ready character defends.
  defend: boolean;
  // Whether nobody quests on stage 3 (it has no quest points: every character stays ready to defend and attack).
  rest: boolean;
};
export const DEFAULT_POLICY: IrePolicy = { choose: "first", keepHome: 2, defend: false, rest: true };

const MOUNT_CODES = ["300072", "300073", "300074"];
const STAGE_3 = "300093";
const ORC_BATTALION = "300041";
// A card that guards a Mount objective (the Mount's attachments hold the guard), or a Mount in the staging area.
const guardsMount = (state: ScenarioState, id: string): boolean => Object.values(state.cards).some((card) => MOUNT_CODES.includes(card.code) && (card.attachments ?? []).includes(id));

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with IRE_POLICY. The players free the Mounts first: they engage and attack the enemy that guards a Mount and travel to the location
// that guards one, leave Orc Battalion (it takes no damage from fewer than 3 attackers) engaged last, and never choose to attach a Mount to an enemy.
const rank = (state: ScenarioState, id: string) => (guardsMount(state, id) ? 0 : state.cards[id]?.code === ORC_BATTALION ? 2 : 1);
const travelToGuard: Rule = (state, ctx) => {
  if (state.window?.kind !== "travel") return null;
  const targets = legalTargets(state, { type: "Travel" }, ctx);
  const guard = targets.find((id) => guardsMount(state, id));
  return guard ? { type: "Travel", locationId: guard } : null;
};
// A Choose between branches never takes the one that attaches a Mount to an enemy (300076, 300077, 300083: on stage 3B it loses the game, and the Mount is lost on every stage), else the first option.
const sparingMounts = chooseOption((_state, options) => options.find((id) => id !== "attach"));
// Before stage 3 nobody defends (the heroes are big, and a ready hero attacks); on stage 3 a ready character defends, so a shadow that offers "attach a Mount or discard the defender" has its second option.
const stageDefence = (policy: IrePolicy): Rule => {
  const defend = defendFirst();
  const spare = undefendedLeastDamaged();
  return (state, ctx, memory) => (policy.defend || state.cards[state.questStage ?? ""]?.code === STAGE_3 ? defend(state, ctx, memory) : spare(state, ctx, memory));
};
const rules = (policy: IrePolicy): Policy => [
  policy.choose === "first" ? sparingMounts : chooseFirstOrLast("last"),
  passCommitWhile((state) => policy.rest && state.cards[state.questStage ?? ""]?.code === STAGE_3),
  commitAllBut(policy.keepHome, (state, id) => state.cards[id]?.zone !== "heroes"),
  (state, ctx, memory) => (policy.rest && state.cards[state.questStage ?? ""]?.code === STAGE_3 && legalIntents(state, ctx).some((intent) => intent.type === "DeclineTravel") ? declineTravel()(state, ctx, memory) : null),
  travelToGuard,
  travelFewestQuestPoints(),
  engageUpTo(10, { rank }),
  attackAllTogether(rank, (state) => state.cards[state.questStage ?? ""]?.code === STAGE_3),
  attackEach({ once: true, rank: (state, id) => rank(state, id) }),
  declineAttack(),
  stageDefence(policy),
];

// Every intent is one the reducer listed.
export function ireIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: IrePolicy = DEFAULT_POLICY): PlayerIntent {
  // The allied decks play the ally in hand at each planning pass (the options' `play`); the other decks hold only free events.
  return policyIntent(rules(policy), { ...IRE_POLICY, play: Object.values(state.cards).some((card) => card.code === ALLY) }, state, ctx, memory);
}

export type IreGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-horse-lords-ire/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type IreGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: IreDecks; outcome: "won" | "lost"; policy?: Partial<IrePolicy>; lossReason?: string };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost): a solo win on Normal and a two-handed win on Normal with the ally decks (the heroes alone cannot defend every attack of stage 3B and still attack Orc Battalion with 3 characters),
// and a loss for each way to lose: a Mount guarded by an enemy on stage 3B (solo and two-handed: the first attack that is undefended and carries a Saddle-slasher shadow forces the attach, and a Mount on an enemy loses at once), every player's threat at 50 and every hero dead.
export const IRE_GOLDENS: readonly IreGolden[] = [
  { name: "solo win: the Orc-host enemies defeated on stage 3B", seatCount: 1, seed: 2, difficulty: "Normal", decks: "allied", outcome: "won" },
  { name: "two-handed win: the Orc-host enemies defeated on stage 3B", seatCount: 2, seed: 12, difficulty: "Normal", decks: "allied", outcome: "won" },
  { name: "solo loss: a Mount on an enemy on stage 3B", seatCount: 1, seed: 5, difficulty: "Easy", decks: "strong", outcome: "lost", lossReason: "A Mount objective is attached to an enemy" },
  { name: "two-handed loss: a Mount on an enemy on stage 3B", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "A Mount objective is attached to an enemy" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 5, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero dead", seatCount: 1, seed: 4, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<IreDecks, IrePolicy>({
  campaign: cycle,
  scenario: ire,
  stats: { ...HERO_STATS, allied: HERO_STATS.strong },
  codes: [...ire.cards.map((card) => card.code)],
  intent: ireIntent,
  policy: DEFAULT_POLICY,
  limit: 2000,
});

export function playGolden(golden: IreGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): IreGame {
  const policy = { ...DEFAULT_POLICY, ...golden.policy };
  return playToEnd(ireStart(golden.seatCount, golden.seed, golden.difficulty, golden.decks), ctx, (state, memory) => ireIntent(state, ctx, memory, policy), 2000, options);
}
