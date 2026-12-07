import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalIntents, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { attackEach, chooseFirstOrLast, chooseOption, commitAllBut, declineAttack, defendFirst, engageUpTo, policyIntent, travelFewestQuestPoints, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const beacon = loadAnyScenario("the-battle-for-the-beacon");

// Test helper. A whole standalone game of The Battle for the Beacon played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players choose the side quest as their
// current quest while Reclaim the Beacon shows on stage 1B (the Dunlendings hold the beacon and the stage cannot be defeated), and the stage itself after that; commit every character, travel to the location with the fewest quest points,
// engage every enemy, attack one enemy each and defend each attack with the first character who may, or leave it undefended when none may. A choice takes the first option.
export const BEACON_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type BeaconDecks = "strong" | "weak" | "brittle";

export const beaconLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const beaconWorld = (decks: BeaconDecks = "strong") => game.world(decks);
export const beaconStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type BeaconPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // Heroes kept out of the quest (the last ones of the seat).
  keepHome: number;
  // Whether a ready character defends (an undefended attack on a Shadow of the Enraged Dunlending's reaches the Beacon).
  defend: boolean;
  // "keep": the cancel Response leaves one progress on Defend the Beacon and the players refill it; "all": it cancels all it can and the side quest is never refilled (the Dunlendings take the beacon back on stage 2B).
  cancel: "keep" | "all";
  // Whether the players quest on Reclaim the Beacon on stage 3B (the players win at the end of the round): without it the Dunlendings hold the beacon and the players lose.
  finish: boolean;
};
export const DEFAULT_POLICY: BeaconPolicy = { choose: "first", keepHome: 1, defend: true, cancel: "keep", finish: true };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with BEACON_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
const SIDE_QUEST = "300070";
const STAGE_2 = "300089";
const STAGE_3 = "300090";
const CANCEL = "300070:response:1";

const sideQuestOf = (state: ScenarioState) => Object.values(state.cards).find((card) => card.code === SIDE_QUEST);
const defendShows = (state: ScenarioState) => sideQuestOf(state)?.face === "B";
const defendProgress = (state: ScenarioState) => sideQuestOf(state)?.progress ?? 0;

// The quest choice (main stage or the side quest). The side quest while Reclaim the Beacon shows (progress flips it to Defend, and stage 1B or 3B cannot be defeated, or the round ends lost, before), and on stage 2B once Defend holds one progress
// or none (the cancel Response needs progress to keep one left); the stage in every other round.
const chooseQuest = (policy: BeaconPolicy): Rule => {
  const questChoice = chooseOption((state, options) => {
    const side = options.find((id) => state.cards[id]?.code === SIDE_QUEST);
    if (side === undefined) return "main";
    const stage = state.cards[state.questStage ?? ""]?.code;
    if (!defendShows(state)) return stage === STAGE_3 && !policy.finish ? "main" : side;
    return stage === STAGE_2 && policy.cancel === "keep" && defendProgress(state) <= 1 ? side : "main";
  });
  return (state, ctx, memory) => (state.window?.kind === "choose" && state.window.options.includes("main") ? questChoice(state, ctx, memory) : null);
};

// The Response of Defend the Beacon: cancel as much damage as leaves one progress on the card (at 0 it flips and the Dunlendings hold the beacon). The amount is a Choose of "1", "2", ... (the largest, but one progress stays).
const cancelBeacon = (policy: BeaconPolicy): Rule => (state, ctx) => {
  if (state.window?.kind === "choose" && state.window.options.every((id) => /^\d+$/.test(id))) {
    const keep = policy.cancel === "all" ? defendProgress(state) : Math.max(1, defendProgress(state) - 1);
    const best = state.window.options.map(Number).filter((amount) => amount <= keep).at(-1);
    return { type: "Choose", optionId: String(best ?? 1) };
  }
  if (state.window?.kind !== "response" || (policy.cancel === "keep" && defendProgress(state) < 2)) return null;
  for (const intent of legalIntents(state, ctx)) if (intent.type === "Trigger" && intent.effectId === CANCEL) return { type: "Trigger", cardId: intent.cardId, effectId: intent.effectId };
  return null;
};

// Any other choice: the first option that is not the Beacon's damage (every either/or of the scenario offers it), else the first.
const sparingBeacon = chooseOption((_state, options) => options.find((id) => id !== "beacon"));

// The enemy to engage first: an Enraged Dunlending last (its engagement deals 1 damage to the Beacon), the others first.
const ENRAGED = "300061";
const engageRank = (state: ScenarioState, id: string) => (state.cards[id]?.code === ENRAGED ? 1 : 0);

const rules = (policy: BeaconPolicy): Policy => [
  chooseQuest(policy),
  cancelBeacon(policy),
  policy.choose === "first" ? sparingBeacon : chooseFirstOrLast("last"),
  commitAllBut(policy.keepHome),
  travelFewestQuestPoints(),
  engageUpTo(10, { rank: engageRank }),
  attackEach({ once: true }),
  declineAttack(),
  policy.defend ? defendFirst() : undefendedLeastDamaged(),
];

// Every intent is one the reducer listed.
export function beaconIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: BeaconPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), BEACON_POLICY, state, ctx, memory);
}

export type BeaconGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-battle-for-the-beacon/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type BeaconGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: BeaconDecks; outcome: "won" | "lost"; policy?: Partial<BeaconPolicy>; lossReason?: string };

// The games to pin (.claude/rules/code-standards.md, Test cost): a true solo win on Normal, two-handed wins on Normal and Easy, and each way to lose. A win flips Reclaim the Beacon to Defend the Beacon on stage 3B (the players control the beacon at the end of the round).
// The losses: the Beacon takes damage up to its hit points (solo and two-handed), the Dunlendings take the beacon back on stage 2B (the Response cancels every progress off Defend the Beacon) and hold it at the end of a round on stage 3B (the players
// never quest on it), every player's threat at 50 ("weak" heroes cannot quest) and every hero dead ("brittle" heroes die to the attacks).
export const BEACON_GOLDENS: readonly BeaconGolden[] = [
  { name: "solo win", seatCount: 1, seed: 5, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win", seatCount: 2, seed: 9, difficulty: "Normal", decks: "strong", outcome: "won", policy: { keepHome: 2 } },
  { name: "Easy two-handed win", seatCount: 2, seed: 16, difficulty: "Easy", decks: "strong", outcome: "won", policy: { keepHome: 2 } },
  { name: "solo loss: the Beacon destroyed", seatCount: 1, seed: 4, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "Erelas Beacon has no hit points remaining" },
  { name: "two-handed loss: the Beacon destroyed", seatCount: 2, seed: 6, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: "Erelas Beacon has no hit points remaining" },
  { name: "solo loss: the Dunlendings retake the beacon on stage 2B", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { cancel: "all" }, lossReason: "The Dunlendings control the beacon" },
  { name: "solo loss: the Dunlendings hold the beacon on stage 3B", seatCount: 1, seed: 28, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { keepHome: 2, finish: false }, lossReason: "The Dunlendings control the beacon" },
  { name: "solo loss: threat 50", seatCount: 1, seed: 3, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "solo loss: every hero dead", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: threat 50", seatCount: 2, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "two-handed loss: every hero dead", seatCount: 2, seed: 3, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<BeaconDecks, BeaconPolicy>({
  campaign: cycle,
  scenario: beacon,
  stats: HERO_STATS,
  codes: [...beacon.cards.map((card) => card.code)],
  intent: beaconIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: BeaconGolden, ctx: ReduceContext): BeaconGame => game.playGolden(golden, ctx);
