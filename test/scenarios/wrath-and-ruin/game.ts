import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackAllTogether, chooseFirstOrLast, commitAllBut, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const ruin = loadAnyScenario("wrath-and-ruin");

// Test helper. A whole standalone game of Wrath and Ruin played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players quest with all but one character, travel to the location with the fewest quest points when they may, engage the enemies of the staging area and the hero kept home attacks. Every Choose window takes the first option.
export const RUIN_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type RuinDecks = "strong" | "weak" | "brittle";

export const ruinLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const ruinWorld = (decks: RuinDecks = "strong") => game.world(decks);
export const ruinStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type RuinPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
};
export const DEFAULT_POLICY: RuinPolicy = { choose: "first" };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with RUIN_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
// Stage 1 travels as the auto-player does. On stage 2B the players travel only to Gate of Dorwinion, once stage 2B holds 12 progress and the control condition lets the players (22014:A:3, 22026:B:2); the win is controlling it at the end of the round (22026:B:4).
const travelToGate: Rule = (state, ctx, memory) => {
  if (state.window?.kind !== "travel") return null;
  const gate = legalTargets(state, { type: "Travel" }, ctx).find((id) => state.cards[id]?.code === "22014");
  if (gate) return { type: "Travel", locationId: gate };
  // On stage 2B the players still take locations into their control to outnumber the staging area (22026:B:2), but never City Forum: its travel adds the resources on it as threat and ends the game.
  return state.cards[state.questStage ?? ""]?.code === "22026" ? travelFewestQuestPoints((current, id) => current.cards[id]?.code !== "21046")(state, ctx, memory) : null;
};
const rules = (policy: RuinPolicy): Policy => [chooseFirstOrLast(policy.choose), travelToGate, commitAllBut(1), archeryLeastDamaged(), undefendedLeastDamaged(), engageUpTo(), attackAllTogether()];

// Every intent is one the reducer listed.
export function ruinIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: RuinPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), RUIN_POLICY, state, ctx, memory);
}

export type RuinGame = PlayedGame;

// The goldens (src/campaign/scenarios/wrath-and-ruin/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type RuinGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: RuinDecks; outcome: "won" | "lost"; policy?: Partial<RuinPolicy>; lossReason?: string };

export const RUIN_GOLDENS: readonly RuinGolden[] = [
  { name: "true solo, won, Normal", seatCount: 1, seed: 4, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Normal", seatCount: 2, seed: 4, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Easy", seatCount: 2, seed: 4, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "true solo, lost, threat reaches 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "true solo, lost, every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<RuinDecks, RuinPolicy>({
  campaign: cycle,
  scenario: ruin,
  stats: HERO_STATS,
  // The scenario's own cards: it has no Nightmare deck.
  codes: [...ruin.cards.map((card) => card.code)],
  intent: ruinIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: RuinGolden, ctx: ReduceContext): RuinGame => game.playGolden(golden, ctx);
