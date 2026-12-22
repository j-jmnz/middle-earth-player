import type { Difficulty } from "../../../src/catalog/scenario-data.ts";
import { characters, legalAttackEnemies } from "../../../src/rules/combat/combat.ts";
import { stagingThreat } from "../../../src/rules/quest/quest.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import type { PolicyOptions } from "../../harness/auto-player.ts";
import { fillerLoadout, HERO_STATS, standaloneGame, type PlayedGame } from "../../harness/game-kit.ts";
import { engageUpTo, policyIntent, travelFewestQuestPoints, triggerActions, undefendedLeastDamaged, type Policy, type Rule } from "../../harness/policy-kit.ts";

const cycle = loadCampaign("fell-summer");
const fangs = loadAnyScenario("fangs-in-the-dark");

// Test helper. A whole standalone game of Fangs in the Dark, true solo or two-handed, with the Bree-landers player the first player decides for. The heroes are the game kit's stand-ins and the decks free events, so the
// outcome depends on the engine, the seed, the encounter deck and the Bree-landers deck. Wolfsbane Jack keeps his printed numbers. There is no campaign: no checklist, no log, no earlier part, no Resolution.
export const FANGS_POLICY: PolicyOptions = { scout: "", prefer: "", protect: "", play: false, act: false };
// The stand-in heroes of the game kit: "strong" wins; "weak" are too small to quest, so the trail goes cold; "brittle" die to an attack; "tense" start at a threat of 42.
export type FangsDecks = "strong" | "weak" | "brittle" | "tense";

export const fangsLoadout = fillerLoadout;

// The goldens' world and the start of a game: the seeded game's parts every scenario shares (test/harness/game-kit.ts).
export const fangsWorld = (decks: FangsDecks = "strong") => game.world(decks);
export const fangsStart = (seatCount: 1 | 2, seed: number, difficulty: Difficulty) => game.start(seatCount, seed, difficulty);

const WOMAN = "309056";
const ORC_EYES = "309060~back";
const MATRIARCH = "309061";
const GIRDLEY = "309060";
const HUNTING_GROUNDS = "309065";

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const jackId = (state: ScenarioState): string => state.seats[state.ally!]!.heroes[0] ?? "";
const humans = (state: ScenarioState): number => state.ally!;
const printedHealth = (ctx: ReduceContext, state: ScenarioState, id: string): number => ctx.cards.get(codeOf(state, id))?.health ?? 0;
const left = (ctx: ReduceContext, state: ScenarioState, id: string): number => printedHealth(ctx, state, id) - (state.cards[id]?.damage ?? 0);
// The Bree-landers' allies that can still be declared.
const readyBree = (state: ScenarioState, ctx: ReduceContext): string[] => characters(state, state.ally!, ctx.cards).filter((id) => id !== jackId(state) && !state.cards[id]!.exhausted && (ctx.cards.get(codeOf(state, id))?.health ?? 0) > 0);
// Orc-eyes first, then Pack Matriarch, then the hardest hitter.
const enemyRank = (state: ScenarioState, ctx: ReduceContext, id: string): number => (codeOf(state, id) === ORC_EYES ? -100 : codeOf(state, id) === MATRIARCH ? -50 : -(ctx.cards.get(codeOf(state, id))?.attack ?? 0));

// The Bree-landers' answers: their two cards, the card Woman of the Woods heals, and a choice of a character that takes harm: never Jack while another can.
const breeCardOrder = [WOMAN, "309055", "309054", "309057", "309058", "309053"];
function choose(state: ScenarioState, ctx: ReduceContext): PlayerIntent | null {
  if (state.window?.kind !== "choose") return null;
  const options = state.window.options;
  const jack = jackId(state);
  const looked = options.filter((id) => breeCardOrder.includes(codeOf(state, id)) && state.cards[id]?.zone === "breeLandersDeck");
  if (looked.length > 0) {
    const best = [...looked].sort((a, b) => breeCardOrder.indexOf(codeOf(state, a)) - breeCardOrder.indexOf(codeOf(state, b)))[0]!;
    return { type: "Choose", optionId: best };
  }
  const top = state.stack.at(-1) as { sourceId?: string | null } | undefined;
  if (options.includes(jack) && codeOf(state, top?.sourceId ?? "") === WOMAN) return { type: "Choose", optionId: jack };
  const harmless = options.filter((id) => id !== jack);
  const hero = harmless.filter((id) => state.cards[id]?.zone === "heroes").sort((a, b) => (state.cards[a]!.damage ?? 0) - (state.cards[b]!.damage ?? 0))[0];
  const enemy = harmless.filter((id) => ctx.cards.get(codeOf(state, id))?.type === "enemy" || codeOf(state, id) === ORC_EYES).sort((a, b) => enemyRank(state, ctx, a) - enemyRank(state, ctx, b))[0];
  return { type: "Choose", optionId: hero ?? enemy ?? harmless[0] ?? options[0]! };
}

// Each player commits the fewest ready heroes that beat the staging area by a margin, the other heroes left to attack; the Bree-landers commit nobody, so their allies and Jack stay ready. While Girdley Island is active and the
// Bree-landers lack two ready allies for Orc-eyes' attacks (the clock allowing), the margin is nothing: no threat is raised and little progress is made.
const QUEST_MARGIN = 10;
function commit(): Rule {
  return (state, ctx) => {
    if (state.mode !== "questCommit" || state.window?.kind !== "pass") return null;
    if (Object.values(state.cards).some((card) => card.committed && card.controller === state.activeSeat)) return { type: "Pass" };
    if (state.activeSeat >= humans(state)) return { type: "Pass" };
    const counters = Object.values(state.cards).find((card) => card.code === "309059")?.resources ?? 0;
    const wait = state.activeLocation && codeOf(state, state.activeLocation) === GIRDLEY && readyBree(state, ctx).length < 2 && counters > 2;
    const need = stagingThreat(state, ctx.cards) + (wait ? 0 : QUEST_MARGIN);
    let have = Object.values(state.cards).filter((card) => card.committed).reduce((sum, card) => sum + (ctx.cards.get(card.code)?.willpower ?? 0), 0);
    const ids: string[] = [];
    // The last player to commit makes up the shortfall; the ones before take their share.
    const share = Math.ceil((need - have) / (humans(state) - state.activeSeat));
    const goal = have + share;
    for (const id of legalTargets(state, { type: "Commit" }, ctx).filter((entry) => state.cards[entry]?.zone === "heroes")) {
      if (have >= goal) break;
      ids.push(id);
      have += ctx.cards.get(codeOf(state, id))?.willpower ?? 0;
    }
    return ids.length > 0 ? { type: "Commit", cardIds: ids } : { type: "Pass" };
  };
}

// An attack on the players goes undefended (their heroes have the health, and stay ready to attack). An attack on the Bree-landers takes an ally that survives it, else Jack while he survives it with room to spare, else any ally.
function defend(): Rule {
  return (state, ctx, memory) => {
    if (state.window?.kind !== "defense") return null;
    if (state.window.seat !== state.ally) return undefendedLeastDamaged()(state, ctx, memory);
    const jack = jackId(state);
    const attack = (ctx.cards.get(codeOf(state, state.window.enemyId))?.attack ?? 0) + 1;
    const offered = legalIntents(state, ctx).some((intent) => intent.type === "DeclareDefender") ? legalTargets(state, { type: "DeclareDefender" }, ctx) : [];
    const survives = (id: string) => attack - (ctx.cards.get(codeOf(state, id))?.defense ?? 0) < left(ctx, state, id);
    const allies = offered.filter((id) => id !== jack);
    const defender =
      allies.filter((id) => state.cards[id]?.zone === "heroes" && state.cards[id]?.controller !== state.ally)[0] ??
      allies.find((id) => survives(id) && codeOf(state, id) !== WOMAN) ??
      (offered.includes(jack) && attack - (ctx.cards.get("309052")?.defense ?? 0) + 2 < left(ctx, state, jack) ? jack : (allies[0] ?? offered[0]));
    if (defender) return { type: "DeclareDefender", defenderId: defender };
    const heroes = legalTargets(state, { type: "Undefended" }, ctx);
    return heroes[0] ? { type: "Undefended", heroId: heroes[0] } : null;
  };
}

// Every ready character that can reach it attacks one enemy together, Orc-eyes and Pack Matriarch first, each enemy once a phase for each player.
function attack(): Rule {
  return (state, ctx) => {
    if (state.window?.kind !== "playerAttack" || !legalIntents(state, ctx).some((intent) => intent.type === "DeclareAttackers")) return null;
    const seat = state.activeSeat;
    const ready = characters(state, seat, ctx.cards).filter((id) => legalTargets(state, { type: "DeclareAttackers", cardId: id }, ctx).length > 0);
    const enemies = [...new Set(ready.flatMap((id) => legalAttackEnemies(state, seat, id, ctx.cards)))].filter((id) => !state.declaredAttacks.includes(`${seat}:${id}`));
    const enemyId = enemies.sort((a, b) => enemyRank(state, ctx, a) - enemyRank(state, ctx, b))[0];
    return enemyId ? { type: "DeclareAttackers", enemyId, attackerIds: ready.filter((id) => legalAttackEnemies(state, seat, id, ctx.cards).includes(enemyId)) } : { type: "DeclineAttack" };
  };
}

// Woman of the Woods heals a hurt Jack; Jack is readied when he is exhausted; every Response of the Bree-landers is taken.
const BREE_RESPONSES = ["309052:response:1", "309053:response:1", "309054:response:1", "309054:response:2", "309055:response:1", "309057:response:1"];
function breeAbilities(): Rule {
  const responses = triggerActions(BREE_RESPONSES);
  const ready = triggerActions(["309052:action:1"]);
  const heal = triggerActions(["309056:action:1"]);
  return (state, ctx, memory) => responses(state, ctx, memory) ?? ready(state, ctx, memory) ?? ((state.cards[jackId(state)]?.damage ?? 0) > 0 ? heal(state, ctx, memory) : null);
}

// The policy (test/harness/policy-kit.ts): a list of rules tried in order, then the auto-player's answer with FANGS_POLICY. It keeps Wolfsbane Jack out of harm: he never quests, he defends only when no ally can, and Woman of the Woods heals him.
const rules = (): Policy => [
  breeAbilities(),
  choose,
  commit(),
  // Travel to anything but Hunting Grounds, which puts a Wolf on the Bree-landers.
  travelFewestQuestPoints((state, id) => codeOf(state, id) !== HUNTING_GROUNDS),
  // The players engage every enemy they can before an engagement check sends it to the Bree-landers, who engage none by choice.
  (state, ctx, memory) => (state.window?.kind === "optionalEngage" && state.activeSeat === state.ally ? { type: "DeclineEngage" } : engageUpTo(5, { rank: (at, id) => enemyRank(at, ctx, id) })(state, ctx, memory)),
  defend(),
  // Each player's ready characters attack together; the Bree-landers attack too (the enemy phase is over).
  attack(),
];

// Every intent is one the reducer listed.
export function fangsIntent(state: ScenarioState, ctx: ReduceContext, memory: Set<string>): PlayerIntent {
  return policyIntent(rules(), FANGS_POLICY, state, ctx, memory);
}

export type FangsGame = PlayedGame;

// The goldens (src/campaign/scenarios/fangs-in-the-dark/golden.test.ts). A standalone game has no earlier parts, Upgraded sides or Mode card.
export type FangsGolden = { name: string; seatCount: 1 | 2; seed: number; difficulty: Difficulty; decks: FangsDecks; outcome: "won" | "lost"; lossReason?: string };

const JACK_LOST = "Wolfsbane Jack left play";
const TRAIL_LOST = "The last time counter was removed from Follow the Trail";
const NO_SEATS = "No seats remain";
export const FANGS_GOLDENS: readonly FangsGolden[] = [
  { name: "solo win: the island explored in round 4, Orc-eyes and Pack Matriarch destroyed", seatCount: 1, seed: 6, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: Woman of the Woods and Northern Hunter at work", seatCount: 2, seed: 10, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "two-handed win: the Bree-landers engaged", seatCount: 2, seed: 29, difficulty: "Normal", decks: "strong", outcome: "won" },
  { name: "lost: Wolfsbane Jack destroyed", seatCount: 1, seed: 22, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: JACK_LOST },
  { name: "lost: the trail goes cold on stage 1", seatCount: 1, seed: 1, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: TRAIL_LOST },
  { name: "lost: the trail goes cold on stage 3", seatCount: 1, seed: 30, difficulty: "Normal", decks: "strong", outcome: "lost", lossReason: TRAIL_LOST },
  { name: "lost: the threat limit", seatCount: 1, seed: 4, difficulty: "Normal", decks: "weak", outcome: "lost", lossReason: NO_SEATS },
  { name: "two-handed loss: every hero destroyed, the Bree-landers left alone", seatCount: 2, seed: 1, difficulty: "Normal", decks: "brittle", outcome: "lost", lossReason: NO_SEATS },
];

const game = standaloneGame<FangsDecks, object>({
  campaign: cycle,
  scenario: fangs,
  stats: HERO_STATS,
  codes: fangs.cards.map((card) => card.code),
  intent: fangsIntent,
  policy: {},
  limit: 1500,
});

export const playGolden = (golden: FangsGolden, ctx: ReduceContext): FangsGame => game.playGolden(golden, ctx);
