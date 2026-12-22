import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackAllTogether, chooseOption, commitAllBut, policyIntent, triggerActions, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const pursuit = loadAnyScenario("the-brandywine-pursuit");

// Test helper. A whole standalone game of The Brandywine Pursuit played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players take Drogo back before he drowns,
// answer each Raft Response, quest with everyone, travel to the first location they may, take each attack on the least damaged hero so every hero stays ready, attack one enemy together and pay a choice in Raft tokens before a character.
export const PURSUIT_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest or to attack; "brittle": strong questers that die to an attack; "steady": strong attackers that quest slowly.
export type PursuitDecks = "strong" | "weak" | "brittle" | "steady";

export const pursuitLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const pursuitWorld = (decks: PursuitDecks = "strong") => game.world(decks);
export const pursuitStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type PursuitPolicy = {
  // Takes Drogo back in the refresh phase (310086:B:1). Without it he drowns.
  rescue: boolean;
  // The River locations just revealed that Drogo turns to his Drowning side to cancel (310086:A:1): Unmapped Falls alone, every one, or none. The decks have no ally, so Unmapped Falls (310095:A:2) left to resolve takes Drogo, and the game is lost.
  cancel: "falls" | "all" | "none";
  // Heroes kept from the quest so they can kill Brigands and claim the Raft's Response (310085:A:2). With 0 every Brigand waits for Sarn Ford.
  home: number;
};
export const DEFAULT_POLICY: PursuitPolicy = { rescue: true, cancel: "falls", home: 0 };

const RESPONSES = ["310085:response:1", "310088:response:1", "310107:response:1"];
// The options that cost no character: Raft tokens (310099, 310106) before a discard, a stronger attack before tokens (310105).
const CHEAPEST = ["attack", "raft"];

const FALLS = "310095";
const fallsRevealed = (state: ScenarioState): boolean => Object.values(state.cards).some((card) => card.code === FALLS && card.zone === "staging");

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with PURSUIT_POLICY.
function rules(policy: PursuitPolicy): Policy {
  const act = triggerActions([...RESPONSES, ...(policy.rescue ? ["310086:action:1"] : [])]);
  const drown = triggerActions(["310086:response:1"]);
  const cancel: Rule = (state, ctx, memory) => (policy.cancel === "all" || (policy.cancel === "falls" && fallsRevealed(state)) ? drown(state, ctx, memory) : null);
  return [chooseOption((_state, options) => CHEAPEST.find((id) => options.includes(id))), cancel, act, ...(policy.home > 0 ? [commitAllBut(policy.home)] : []), undefendedLeastDamaged(), attackAllTogether()];
}

// Every intent is one the reducer listed.
export function pursuitIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: PursuitPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), PURSUIT_POLICY, state, ctx, memory);
}

export type PursuitGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-brandywine-pursuit/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type PursuitGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: PursuitDecks; outcome: "won" | "lost"; policy?: Partial<PursuitPolicy>; lossReason?: string };

// The games (under 700 intents in all, .claude/rules/code-standards.md, Test cost). The wins defeat every Brigand at Sarn Ford: true solo and two-handed, one with a hero kept home so Brigands die on the River and the Raft gains
// tokens, one with Drogo turned at every River location and taken back. The losses are each way the cards print (Drogo drowned, Drogo discarded by Unmapped Falls) and the two ways of every scenario (threat 50, every hero destroyed,
// true solo and two-handed). The scenario has no Nightmare deck.
export const PURSUIT_GOLDENS: readonly PursuitGolden[] = [
  { name: "solo win: Sarn Ford", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: Sarn Ford", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "solo win: a hero kept home", seatCount: 1, seed: 14, difficulty: "Normal", decks: "strong", outcome: "won", policy: { home: 1 } },
  { name: "solo win: Drogo turned at every River location", seatCount: 1, seed: 4, difficulty: "Normal", decks: "strong", outcome: "won", policy: { cancel: "all" } },
  { name: "solo loss: Drogo drowns", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { cancel: "all", rescue: false }, lossReason: "Drogo Baggins left play" },
  { name: "solo loss: Unmapped Falls takes Drogo", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { cancel: "none" }, lossReason: "Drogo Baggins left play" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero destroyed at Sarn Ford", seatCount: 1, seed: 30, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero destroyed", seatCount: 2, seed: 11, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<PursuitDecks, PursuitPolicy>({
  campaign: cycle,
  scenario: pursuit,
  stats: HERO_STATS,
  codes: [...pursuit.cards.map((card) => card.code)],
  intent: pursuitIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: PursuitGolden, ctx: ReduceContext, options: { trail?: boolean } = {}): PursuitGame => game.playGolden(golden, ctx, options);
