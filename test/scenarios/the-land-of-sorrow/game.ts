import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { archeryLeastDamaged, attackAllTogether, chooseOption, commitAllBut, engageUpTo, policyIntent, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const sorrow = loadAnyScenario("the-land-of-sorrow");

// Test helper. A whole standalone game of The Land of Sorrow played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The players quest with all but one hero, travel to a Camp whenever the travel window offers one (and never otherwise), engage the enemies of the staging area and attack together, the Wardens first; the Captives never commit, attack, defend or take damage by choice.
export const SORROW_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type SorrowDecks = "strong" | "weak" | "brittle";

export const sorrowLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const sorrowWorld = (decks: SorrowDecks = "strong") => game.world(decks);
export const sorrowStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

export type SorrowPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // The players keep the Captives from every choice that hurts one (the default), or take the first option, so a Cruelty of Mordor damages them.
  spare: boolean;
};
export const DEFAULT_POLICY: SorrowPolicy = { choose: "first", spare: true };

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with SORROW_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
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
// The three Captives (Edrahil, Arador, Farin) must live: the stage cannot be defeated without them and a Captive that leaves play loses the game. Nobody defends, an undefended attack and the archery go to a hero, never to a Captive.
// The players travel to a Camp when a travel window offers one (a Warden in play shuts them all) and decline otherwise, so the Camps free the three Captives on stage 1, then the Wardens come out and are beaten before stage 2B.
const CAPTIVES = ["22124", "22125", "22126"];
const CAMPS = ["22121", "22122", "22123"];
const isCaptive = (state: ScenarioState, id: string) => CAPTIVES.includes(state.cards[id]?.code ?? "");
const camp: Rule = (state, ctx) => {
  if (state.window?.kind !== "travel") return null;
  const place = legalTargets(state, { type: "Travel" }, ctx).find((id) => CAMPS.includes(state.cards[id]?.code ?? ""));
  return place ? { type: "Travel", locationId: place } : { type: "DeclineTravel" };
};
// A Choose window takes a card that is no Captive (Cruelty of Mordor, Working Fields and the Whip name one to hurt); Cruelty's second choice takes the threat while a Captive is damaged, since the damage would hit it.
const hurtsCaptive = (state: ScenarioState) => Object.values(state.cards).some((card) => CAPTIVES.includes(card.code) && card.zone === "play" && (card.damage ?? 0) > 0);
const spareCaptives = (state: ScenarioState, options: readonly string[]) => (options.includes("threat") && hurtsCaptive(state) ? "threat" : options.find((id) => state.cards[id] && !isCaptive(state, id)));
const WARDENS = ["22118", "22119", "22120"];
const wardenFirst = (state: ScenarioState, enemyId: string) => (WARDENS.includes(state.cards[enemyId]?.code ?? "") ? 0 : 1);
const rules = (policy: SorrowPolicy): Policy => [chooseOption(policy.spare ? spareCaptives : () => undefined, policy.choose), camp, commitAllBut(1, isCaptive), archeryLeastDamaged(isCaptive), undefendedLeastDamaged(isCaptive), engageUpTo(), attackAllTogether(wardenFirst, (state, id) => !isCaptive(state, id))];

// Every intent is one the reducer listed.
export function sorrowIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: SorrowPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), SORROW_POLICY, state, ctx, memory);
}

export type SorrowGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-land-of-sorrow/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type SorrowGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: SorrowDecks; outcome: "won" | "lost"; policy?: Partial<SorrowPolicy>; lossReason?: string };

export const SORROW_GOLDENS: readonly SorrowGolden[] = [
  { name: "true solo, won, Normal", seatCount: 1, seed: 5, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "true solo, won, Easy", seatCount: 1, seed: 5, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Normal", seatCount: 2, seed: 5, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed, won, Easy", seatCount: 2, seed: 5, difficulty: "Easy", decks: "strong", outcome: "won" },
  { name: "two-handed, lost, a Captive leaves play", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { spare: false }, lossReason: "Edrahil left play" },
  { name: "two-handed, lost, Arador leaves play", seatCount: 2, seed: 1, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { spare: false }, lossReason: "Arador left play" },
  { name: "two-handed, lost, Farin leaves play", seatCount: 2, seed: 6, difficulty: "Easy", decks: "strong", outcome: "lost", policy: { spare: false }, lossReason: "Farin left play" },
  { name: "true solo, lost, threat reaches 50", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
  { name: "true solo, lost, every hero destroyed", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<SorrowDecks, SorrowPolicy>({
  campaign: cycle,
  scenario: sorrow,
  stats: HERO_STATS,
  // The scenario's own cards: it has no Nightmare deck.
  codes: [...sorrow.cards.map((card) => card.code)],
  intent: sorrowIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: SorrowGolden, ctx: ReduceContext): SorrowGame => game.playGolden(golden, ctx);
