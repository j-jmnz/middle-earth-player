import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { topFrame } from "../../../src/rules/windows/windows.ts";
import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackAllTogether, chooseOption, commitAllBut, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const wainriders = loadAnyScenario("challenge-of-the-wainriders");

// Test helper. A whole standalone game of Challenge of the Wainriders played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players quest with all but one character, travel to the location with the fewest quest points, engage the enemies of the staging area and attack together. A racing test asks which ready character to exhaust: the one with the most of the stat the stage tests, so the character kept home is the one the test needs (stages 1 and 4 Defense, 2 and 6 Attack, 3 and 5 Willpower). Every other Choose window takes the first option.
export const WAINRIDERS_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win or lose the race; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type WainridersDecks = "strong" | "weak" | "brittle";

export const wainridersLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const wainridersWorld = (decks: WainridersDecks = "strong") => game.world(decks);
export const wainridersStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type WainridersPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: WainridersPolicy = { choose: "first" };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with WAINRIDERS_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
//   chooseFirstOrLast(which)  a Choose window takes the first or the last option
//   chooseOption(wanted, otherwise)  a Choose window takes the option `wanted` names for the options offered, else the first or last
//   commitAllBut(reserve, keepHome)  the quest commit: every character but the last `reserve` heroes (and those `keepHome` names)
//   travelFewestQuestPoints(allow)  a travel window: the location with the fewest quest points (one `allow` permits), else decline
//   declineTravel()  a travel window: decline
//   defendFirst(perRound)  a defense window: the first character who may defends (the first `perRound` attacks of a seat's round), else the first hero is undefended
//   undefendedLeastDamaged(except)  a defense window: nobody defends, the least damaged hero takes the attack (the others stay ready to attack)
//   archeryLeastDamaged(skip)  an archery window: all the damage to the least damaged character
//   attackAllTogether(rank, may)  the player attack window: every ready character attacks the enemy of the lowest `rank` (else the first) together
//   attackEach(options)  the player attack window: the first ready character attacks alone, so each takes a different enemy when `once`
//   declineAttack()  the player attack window: decline to attack
//   engageUpTo(most, options)  the optional engagement step: engage the enemy of the lowest `rank` (`allow` permits) while engaged with fewer than `most`
//   triggerActions(effectIds, oncePerRound)  an Action or Response of the records named, each time (or once a round) the engine offers it and the seat can pay
//   passCommitWhile(when)  the quest commit: pass without committing while `when` holds
// A Choose window of cards: the card with the most of a stat. A racing test asks the first player which ready character to exhaust, so the stat is the one that test counts (the RacingTest instruction's own, Ravine Ledge's Travel test included); any other window of cards
// (Crowded Track's search for an enemy) takes the most of the stat the current stage tests (stages 1 and 4 Defense, 2 and 6 Attack, 3 and 5 Willpower), Attack with no stage.
const STAT_OF_STAGE: Record<string, "attack" | "defense" | "willpower"> = { "22075": "defense", "22076": "attack", "22077": "willpower", "22078": "defense", "22079": "willpower", "22080": "attack" };
const bestRacer = (state: ScenarioState, options: readonly string[], ctx: ReduceContext): string | undefined => {
  if (!options.every((id) => state.cards[id])) return undefined;
  const data = topFrame(state)?.data;
  const wait = data?.kind === "effect" ? data.wait : undefined;
  const test = wait?.kind === "target" && wait.item.instruction.verb === "RacingTest" ? wait.item.instruction : undefined;
  const stat = test?.stat ?? STAT_OF_STAGE[state.cards[state.questStage ?? ""]?.code ?? ""] ?? "attack";
  const value = (id: string) => ctx.cards.get(state.cards[id]?.code ?? "")?.[stat] ?? 0;
  return [...options].sort((left, right) => value(right) - value(left))[0];
};
const rules = (policy: WainridersPolicy, ctx: ReduceContext): Policy => [
  chooseOption((state, options) => bestRacer(state, options, ctx), policy.choose),
  travelFewestQuestPoints(),
  commitAllBut(1),
  archeryLeastDamaged(),
  undefendedLeastDamaged(),
  engageUpTo(),
  attackAllTogether(),
];

// Every intent is one the reducer listed.
export function wainridersIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: WainridersPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy, ctx), WAINRIDERS_POLICY, state, ctx, memory);
}

export type WainridersGame = PlayedGame;

// The goldens (src/campaign/scenarios/challenge-of-the-wainriders/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type WainridersGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: WainridersDecks; outcome: "won" | "lost"; policy?: Partial<WainridersPolicy>; lossReason?: string };

export const WAINRIDERS_GOLDENS: readonly WainridersGolden[] = [
  { name: "true solo, won, Normal", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Normal", seatCount: 2, seed: 2, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Easy", seatCount: 2, seed: 2, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "true solo, lost, The Wainriders complete two circuits", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "The Wainriders completed the circuit twice" },
  { name: "true solo, lost, threat reaches 50", seatCount: 1, seed: 3, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "true solo, lost, every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<WainridersDecks, WainridersPolicy>({
  campaign: cycle,
  scenario: wainriders,
  stats: HERO_STATS,
  // The scenario's own cards: it has no Nightmare deck.
  codes: [...wainriders.cards.map((card) => card.code)],
  intent: wainridersIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: WainridersGolden, ctx: ReduceContext): WainridersGame => game.playGolden(golden, ctx);
