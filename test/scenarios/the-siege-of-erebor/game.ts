import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import type { PlayerIntent, ReduceContext, ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackEach, chooseFirstOrLast, commitAllBut, engageUpTo, policyIntent, type Rule, travelFewestQuestPoints, triggerActions, undefendedLeastDamaged, type Policy } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const erebor = loadAnyScenario("the-siege-of-erebor");

// Test helper. A whole standalone game of The Siege of Erebor played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. TODO: say how the players travel, engage and answer the choices this scenario asks.
export const EREBOR_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type EreborDecks = "strong" | "tense" | "keen" | "weak" | "brittle";

export const ereborLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const ereborWorld = (decks: EreborDecks = "strong") => game.world(decks);
export const ereborStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type EreborPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // The stage a player chooses at the start of a round: "crowded" (the stage with the most enemies in its staging area, the westmost on a tie), "west" (Erebor), "east" (the eastmost in play).
  stage: "crowded" | "west" | "east" | "dale" | "riverlands";
  // The characters of each seat that stay home from the quest.
  reserve: number;
};
export const DEFAULT_POLICY: EreborPolicy = { choose: "first", stage: "crowded", reserve: 2 };

// The Responses of the main quests the policy takes (Dale: damage to an enemy; The Riverlands: heal a main quest; The Eastern Defenses: draw; Erebor: Gate of Erebor joins its staging area).
const RESPONSES = ["502004:response:1", "502003:response:1", "502002:response:1"];

// The stage choice at the start of a round (src/rules/families/alep-standalone/siege/choose.ts): the options are the main quest cards of the stages in play, westmost first.
function chooseStage(policy: EreborPolicy): Rule {
  return (state, ctx) => {
    const siege = state.siege;
    if (!siege || state.window?.kind !== "choose") return null;
    const options = state.window.options;
    const stages = siege.stages.filter((stage) => stage.quest != null && options.includes(stage.quest));
    if (stages.length !== options.length || stages.length === 0) return null;
    // The enemies in a stage's staging area; the second player asked keeps off the stage the first player chose.
    const enemies = (stage: (typeof stages)[number]) => stage.staging.filter((id) => ctx.cards.get(state.cards[id]?.code ?? "")?.type === "enemy").length;
    const taken = state.activeSeat === state.firstPlayer || state.seatCount < 2 ? null : siege.at[state.firstPlayer];
    const open = stages.filter((stage) => siege.stages.indexOf(stage) !== taken);
    const pool = open.length > 0 ? open : stages;
    const best = policy.stage === "riverlands" ? (pool.find((stage) => stage.num === 3) ?? pool[0]) : policy.stage === "dale" ? (pool.find((stage) => stage.num === 4) ?? pool[0]) : policy.stage === "west" ? pool[0] : policy.stage === "east" ? pool.at(-1) : pool.reduce((most, stage) => (enemies(stage) > enemies(most) ? stage : most));
    return { type: "Choose", optionId: best?.quest ?? options[0] ?? "" };
  };
}

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with EREBOR_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
const rules = (policy: EreborPolicy): Policy => [chooseStage(policy), triggerActions(RESPONSES), chooseFirstOrLast(policy.choose), commitAllBut(policy.reserve), travelFewestQuestPoints(), engageUpTo(8), undefendedLeastDamaged(), attackEach({ once: true })];

// Every intent is one the reducer listed.
export function ereborIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: EreborPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), EREBOR_POLICY, state, ctx, memory);
}

export type EreborGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-siege-of-erebor/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type EreborGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: EreborDecks; outcome: "won" | "lost"; policy?: Partial<EreborPolicy>; lossReason?: string };

// The games to pin (about 1500 intents in all, .claude/rules/code-standards.md, Test cost): wins true solo on Normal and Easy and two-handed on Normal (the players at different stages for some rounds), and the ways to lose: Erebor
// abandoned (heroes of threat 3 never engage an enemy), every player's threat at 50 (heroes too small to quest) and every hero destroyed. The wins use "keen" heroes: a starting threat of 10 each, so the enemies of an engagement cost
// of 30 or less come to the players.
export const EREBOR_GOLDENS: readonly EreborGolden[] = [
  { name: "solo win", seatCount: 1, seed: 160, difficulty: "Normal", decks: "keen", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 10, difficulty: "Normal", decks: "keen", outcome: "won", policy: { reserve: 1 } },
  { name: "solo win on Easy", seatCount: 1, seed: 3, difficulty: "Easy", decks: "keen", outcome: "won" },
  { name: "solo loss: Erebor abandoned", seatCount: 1, seed: 1, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "Erebor left play" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<EreborDecks, EreborPolicy>({
  campaign: cycle,
  scenario: erebor,
  stats: { strong: HERO_STATS.strong, tense: HERO_STATS.tense, keen: { ...HERO_STATS.strong, threat: 10 }, weak: HERO_STATS.weak, brittle: HERO_STATS.brittle },
  // TODO: the cards a game loads besides the scenario's piles and its Nightmare deck.
  codes: [...erebor.cards.map((card) => card.code)],
  intent: ereborIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: EreborGolden, ctx: ReduceContext): EreborGame => game.playGolden(golden, ctx);
