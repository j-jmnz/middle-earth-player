import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, attackEach, chooseFirstOrLast, declineAttack, engageUpTo, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const bloodisen = loadAnyScenario("blood-in-the-isen");

// Test helper. A whole standalone game of Blood in the Isen played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players quest with one hero a seat (the progress goes to West Bank first, then the stage), keep the rest ready, take every
// token removal the Axe-hand and Contested Battleground offer, answer Grimrede's tax as the golden's policy says (pay or take the reduction), nobody defends (the least damaged hero takes each attack, so the others stay ready to attack; the heroes of the "brittle" decks die to it), engage whatever may be engaged (Ealdwulf once the
// stage 3 quest points are in), and attack Grimrede (once stage 2B holds his engagement) and then Ealdwulf together with every ready character. The Fords hold no cost for the stand-in heroes (a hero counts 0).
export const BLOODISEN_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
export type BloodisenDecks = "strong" | "weak" | "brittle" | "steady";

export const bloodisenLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const bloodisenWorld = (decks: BloodisenDecks = "strong") => game.world(decks);
export const bloodisenStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type BloodisenPolicy = {
  // The option a Choose window with these answers takes when the policy has no answer: the first or the last.
  choose: "first" | "last";
  // Grimrede's tax (306194:A:2): every player deals 1 damage to an undamaged character ("pay") or the tokens placed are 1 fewer ("reduce").
  tax: "pay" | "reduce" | "both";
  // The heroes of a seat that quest each round: the rest stay ready to attack.
  quest: number;
  // The players do not travel to West Bank while the Fords objective holds fewer than its 10 tokens.
  fill: boolean;
};
export const DEFAULT_POLICY: BloodisenPolicy = { choose: "first", tax: "pay", quest: 1, fill: false };

const codeOf = (state: ScenarioState, id: string | null | undefined): string => state.cards[id ?? ""]?.code ?? "";
const EALDWULF = "306192";
const GRIMREDE = "306194";

// A tax question's answer: "both" pays in odd rounds and takes the reduction in even ones.
const taxAnswer = (policy: BloodisenPolicy, round: number): "pay" | "reduce" => (policy.tax === "both" ? (round % 2 === 1 ? "pay" : "reduce") : policy.tax);

// The answers of the Choose windows this scenario asks: the tax, the removal of a Fords token over the damage or the battle, no character discarded to Heavy Losses, no card discarded to the Axe-hand's shadow.
const answers = (policy: BloodisenPolicy): Rule => (state) => {
  if (state.window?.kind !== "choose") return null;
  const options = state.window.options;
  const wanted = options.includes("pay") && options.includes("reduce") ? taxAnswer(policy, state.round) : options.includes("remove") ? "remove" : options.includes("stop") ? "stop" : options.includes("keep") ? "keep" : null;
  return wanted ? { type: "Choose", optionId: wanted } : null;
};

// The Fords objective while stage 1 holds West Bank in play and the objective holds fewer than West Bank's 10 tokens: the players do not travel to West Bank (their progress sits on the stage, which West Bank keeps from advancing),
// so the tokens reach the cap and the placements after it are cut.
const FORDS = "306193";
const STAGE_1 = "306207";
const filling = (state: ScenarioState): boolean => {
  const fords = Object.values(state.cards).find((card) => card.code === FORDS && card.zone === "staging");
  return fords != null && fords.face !== "B" && codeOf(state, state.questStage) === STAGE_1 && fords.resources < 10;
};
const holdBack: Rule = (state) => (state.window?.kind === "travel" && filling(state) ? { type: "DeclineTravel" } : null);

// The quest commit: the first ready hero of the seat quests alone, so the others stay ready to attack.
const questers = (policy: BloodisenPolicy): Rule => (state, ctx) => {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return null;
  const heroes = legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.seats[state.activeSeat]?.heroes.includes(id));
  return heroes.length > 0 ? { type: "Commit", cardIds: heroes.slice(0, policy.quest) } : null;
};

// The enemy the players want most: Ealdwulf, then Grimrede, then the rest.
const rank = (state: ScenarioState, id: string): number => (codeOf(state, id) === EALDWULF ? 0 : codeOf(state, id) === GRIMREDE ? 1 : 2);

const rules = (policy: BloodisenPolicy): Policy => [
  answers(policy),
  ...(policy.fill ? [holdBack] : []),
  questers(policy),
  engageUpTo(10, { rank }),
  attackAllTogether(rank),
  attackEach({ once: true }),
  declineAttack(),
  undefendedLeastDamaged(),
  chooseFirstOrLast(policy.choose),
];

// Every intent is one the reducer listed.
export function bloodisenIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: BloodisenPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), BLOODISEN_POLICY, state, ctx, memory);
}

// The saved decklists' answer (scripts/e2e/oaths-of-the-rohirrim/blood-in-the-isen.ts): the same rules, with real cards in the decks played and their Actions used.
export function bloodisenSavedIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>): PlayerIntent {
  return policyIntent(rules(DEFAULT_POLICY), { ...BLOODISEN_POLICY, play: true, act: true }, state, ctx, memory);
}

export type BloodisenGame = PlayedGame;

// The goldens (src/campaign/scenarios/blood-in-the-isen/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type BloodisenGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: BloodisenDecks; outcome: "won" | "lost"; policy?: Partial<BloodisenPolicy>; lossReason?: string };

// The games to pin (at most 3000 intents in all, .claude/rules/code-standards.md, Test cost). The wins use the "steady" heroes (willpower 6, two quest, one stays home) and do not travel to West Bank until the Fords objective holds its 10 tokens,
// so the cap is reached on both sides of West Bank and the tax is answered both ways; each destroys Grimrede on stage 2B and Ealdwulf on stage 3B by real attacks. True solo on Normal; two-handed on Normal (Rohan Renegade's shadow moves Grimrede to
// the next player and back); true solo on Easy. The losses: every seat out on threat 50 (heroes too small to quest) and every hero dead (two-handed, heroes too brittle to survive an attack). The scenario names no loss of its own.
const WIN = { tax: "both", quest: 2, fill: true } as const satisfies Partial<BloodisenPolicy>;
export const BLOODISEN_GOLDENS: readonly BloodisenGolden[] = [
  { name: "solo win: the Fords capped at 10 and 15, Grimrede and then Ealdwulf destroyed", seatCount: 1, seed: 2, difficulty: "Normal", decks: "steady", outcome: "won", policy: WIN },
  { name: "two-handed win: Grimrede moved to the next player and back", seatCount: 2, seed: 2, difficulty: "Normal", decks: "steady", outcome: "won", policy: WIN },
  { name: "solo win on Easy", seatCount: 1, seed: 2, difficulty: "Easy", decks: "steady", outcome: "won", policy: WIN },
  { name: "solo loss: threat 50", seatCount: 1, seed: 2, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 3, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<BloodisenDecks, BloodisenPolicy>({
  campaign: cycle,
  scenario: bloodisen,
  stats: HERO_STATS,
  codes: [...bloodisen.cards.map((card) => card.code)],
  intent: bloodisenIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: BloodisenGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): BloodisenGame => game.playGolden(golden, ctx, { trail: options.trail });
