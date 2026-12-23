import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { collectionTaken } from "../../../src/campaign/world.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { hasTrait } from "../../../src/rules/interpret/conditions.ts";
import { archeryLeastDamaged, attackAllTogether, chooseFirstOrLast, commitAllBut, commitUpTo, declineAttack, engageUpTo, policyIntent, undefendedLeastDamaged, travelFewestQuestPoints, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const galadriel = loadAnyScenario("the-mirror-of-galadriel");

// Test helper. A whole standalone game of The Mirror of Galadriel played by the auto-player, true solo or two-handed. The heroes are big numbers (or too small to quest, or too brittle to survive an attack) and the decks free
// events, so the outcome depends on the engine, the seed and the encounter deck, not on player card play. There is no campaign: no checklist, no log, no earlier part, no Resolution. The policy: the first player chooses the four modules the golden names (the first option of any other choice), every character but the last hero quests until stage 4B (where one hero quests, so the Villain stage takes little progress), the players travel to the location with the fewest quest points, engage the Commanders and the other enemy the Villain's rules leave open, nobody defends, and every ready character attacks the Commanders first, then the Villain.
export const GALADRIEL_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// "strong": big-number heroes that win; "weak": heroes too small to quest, so the players lose on threat; "brittle": strong questers that die to an attack.
export type GaladrielDecks = "strong" | "weak" | "brittle";

export const galadrielLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const galadrielWorld = (decks: GaladrielDecks = "strong") => game.world(decks);
export const galadrielStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

// The four modules the first player chooses before the heroes' Setup (505005:A:1): the code of the objective taken in each. Set 1: The Ring Comes to Gondor and The Dark Lord Beckons (Sauron); Set 2: The Ring Stays in the Shire and Take It, Gandalf!.
export type GaladrielModules = { scenario: string; villain: string; wave1: string; wave2: string };
export const SET_1: GaladrielModules = { scenario: "505020", villain: "505043", wave1: "505021", wave2: "505032" };
export const SET_2: GaladrielModules = { scenario: "506069", villain: "506072", wave1: "506070", wave2: "506071" };

export type GaladrielPolicy = {
  // The option a Choose window with these answers takes: the first or the last.
  choose: "first" | "last";
  // The objectives the first player chooses at the module choice.
  modules: GaladrielModules;
  // Whether the players attack: false leaves the Villain alone, so the last stage runs out of time.
  fight: boolean;
};
export const DEFAULT_POLICY: GaladrielPolicy = { choose: "first", modules: SET_1, fight: true };

// The module choice: the Choose window whose options are objective cards takes the one the policy names for it.
const MODULE_CODES = (modules: GaladrielModules): string[] => [modules.scenario, modules.villain, modules.wave1, modules.wave2];
const chooseModules = (modules: GaladrielModules): Rule => (state) => {
  if (state.window?.kind !== "choose") return null;
  const wanted = MODULE_CODES(modules);
  const taken = state.window.options.find((id) => wanted.includes(state.cards[id]?.code ?? ""));
  return taken ? { type: "Choose", optionId: taken } : null;
};

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with GALADRIEL_POLICY. A rule answers its own window and returns null for any other. The kit's rules:
//   chooseFirstOrLast(which)  a Choose window takes the first or the last option
//   chooseOption(wanted, otherwise)  a Choose window takes the option `wanted` names for the options offered, else the first or last
//   commitAllBut(reserve, keepHome)  the quest commit: every character but the last `reserve` heroes (and those `keepHome` names)
//   commitUpTo(most, when)  the quest commit, while `when` holds: the first `most` characters the engine lists for the seat (a hero or an ally)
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
// The enemy attacked and engaged first: the Commanders (the Villain cannot take damage while one is in play, 505008:B:2), then the Villain, then the others.
const rankEnemy = (state: ScenarioState, enemyId: string, ctx: ReduceContext): number => (hasTrait(state, enemyId, "Commander", ctx) ? 0 : hasTrait(state, enemyId, "Villain", ctx) ? 1 : 2);
// At stage 4B any progress counts: the stage is defeated at X (10 Per Player) and the players lose (505008:B:3), and a failed quest puts Retreat progress on it, so one hero quests (willpower 20 against the staging area's threat) and the rest stay ready to attack.
// It commits the first character the engine lists for the seat (a hero or an ally), one for each seat.
const commitAtVillain: Rule = commitUpTo(1, (state) => state.cards[state.questStage ?? ""]?.code === "505008");
// Gandalf, a hero once Take It, Gandalf! puts him into play, carries The One Ring: the players never give him an attack's damage, so the Ring stays in play.
const holdsRing = (state: ScenarioState, id: string): boolean => state.cards[id]?.code === "506087";
const rules = (policy: GaladrielPolicy): Policy => [
  chooseModules(policy.modules),
  chooseFirstOrLast(policy.choose),
  commitAtVillain,
  commitAllBut(1),
  travelFewestQuestPoints(),
  (state, ctx, memory) => engageUpTo(8, { allow: (_state, id) => rankEnemy(state, id, ctx) < 1 || hasTrait(state, id, "Villain", ctx), rank: (_state, id) => rankEnemy(state, id, ctx) })(state, ctx, memory),
  undefendedLeastDamaged(holdsRing),
  archeryLeastDamaged(holdsRing),
  policy.fight ? (state, ctx, memory) => attackAllTogether((_state, id) => rankEnemy(state, id, ctx))(state, ctx, memory) : declineAttack(),
];

// Every intent is one the reducer listed.
export function galadrielIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>, policy: GaladrielPolicy = DEFAULT_POLICY): PlayerIntent {
  return policyIntent(rules(policy), GALADRIEL_POLICY, state, ctx, memory);
}

export type GaladrielGame = PlayedGame;

// The goldens (src/campaign/scenarios/the-mirror-of-galadriel/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type GaladrielGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: GaladrielDecks; outcome: "won" | "lost"; policy?: Partial<GaladrielPolicy>; lossReason?: string };

// The module choice decides which cards are in play, so the wins between them take both sets' Scenario and Villain (Sauron; Gandalf, so 506087:B:2's deck tops play) and Wave objectives of both sets: a Wave 1 treachery title (505021), Commander enemies
// (505025, 505040, 506070) and Set 2's The Boss (506071). Each win kills the Villain before stage 4B is defeated or runs out of time; the two-handed games use both active locations, and the Sauron one earns boons (the Gandalf one, with the Wave 1 Commander 505023, does not: see golden.test.ts). Losses: the Villain stage is defeated (the players
// never attack, so Retreat and the quest put 10 progress on it), The One Ring leaves play (the hero that holds it dies) and no seat remains (heroes too small to quest, with a high starting threat). The loss on the last time counter has a spec row (505008:B:3), not a game.
export const GALADRIEL_GOLDENS: readonly GaladrielGolden[] = [
  { name: "solo win: Sauron", seatCount: 1, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won", policy: { modules: { ...SET_1, wave1: "505021", wave2: "505032" } } },
  { name: "two-handed win: Sauron", seatCount: 2, seed: 3, difficulty: "Normal", decks: "strong", outcome: "won", policy: { modules: { ...SET_1, wave1: "505025", wave2: "505040" } } },
  { name: "solo win: Gandalf", seatCount: 1, seed: 31, difficulty: "Normal", decks: "strong", outcome: "won", policy: { modules: SET_2 } },
  { name: "two-handed win: Gandalf", seatCount: 2, seed: 11, difficulty: "Normal", decks: "strong", outcome: "won", policy: { modules: { ...SET_2, wave1: "505023" } } },
  { name: "solo loss: The Villain stage was defeated", seatCount: 1, seed: 2, difficulty: "Normal", decks: "strong", outcome: "lost", policy: { fight: false }, lossReason: "The Villain stage was defeated" },
  { name: "solo loss: The One Ring left play", seatCount: 1, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: "The One Ring left play" },
  { name: "solo loss: no seats remain", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: "No seats remain" },
];

const game = standaloneGame<GaladrielDecks, GaladrielPolicy>({
  campaign: cycle,
  scenario: galadriel,
  // "weak" heroes start at a threat of 16 each, so the players are eliminated on threat before the Villain stage's Retreat progress (505008:B:3) defeats it.
  stats: { ...HERO_STATS, strong: { ...HERO_STATS.strong, attack: 30, health: 1000 }, weak: { ...HERO_STATS.weak, threat: 16 } },
  // The cards the Wave objectives take from the collection (BuildWaveDeck), as the app's world loads them.
  codes: [...galadriel.cards.map((card) => card.code), ...collectionTaken(EFFECTS, new Set(galadriel.cards.map((card) => card.code)))],
  intent: galadrielIntent,
  policy: DEFAULT_POLICY,
  limit: 6000,
});

export const playGolden = (golden: GaladrielGolden, ctx: ReduceContext): GaladrielGame => game.playGolden(golden, ctx, { trail: true });
