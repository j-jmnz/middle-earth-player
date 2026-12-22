// Rules: mec109.campaign-mode, rr.campaign-cards, ltp.campaign-cards, rr.boons, rr.burdens, ltp.scoring, rr.scoring,
// faq.scoring (data/rules/entries.json).
//
// A scenario played as a standalone adventure (mec109.campaign-mode: "Saga expansions are designed for campaign play, but
// players can still play the scenarios as standalone adventures if they choose"). The saga rules still run: the
// Ring-bearer, The One Ring and the Fellowship sphere are the saga's (mec109.setting-up-the-game), not the campaign's.
// What Campaign Mode adds is left out: the campaign card is placed only while setting up in Campaign Mode and its
// Resolution followed only after a campaign win (rr.campaign-cards), boons and burdens are earned in Campaign Mode and are
// never in the game until then (rr.boons, rr.burdens), and there is no log, pool, threat penalty or fallen hero. A won
// game is scored by the Learn to Play's system, which is for "players who enjoy playing through the same scenario
// multiple times" (ltp.scoring). Pure.
import { z } from "zod";

import type { ScenarioState } from "../rules/engine/reduce.ts";
import { resolutionResult } from "../rules/setup/resolution.ts";
import type { StartScenario } from "../rules/setup/setup.ts";

import { comingSoonProblems, difficultyProblems, loadoutProblems, needsRingBearerSlot, type LoadoutInput, type Problem } from "./briefing.ts";
import type { LoadoutSeat } from "./loadout.ts";
import type { Checkpoint } from "./checkpoint.ts";
import { beginActive, type ActiveScenario, type ReplayObserver } from "./replay.ts";
import { poolProblems, type PacksOf } from "./progression/pool.ts";
import { dealtLoadoutSchema, parseActive } from "./save.ts";
import type { GameReport } from "./report.ts";
import { completedRounds, scoreOf, type ScenarioScore } from "./score.ts";
import { continueFrom, resumeFrom, type Continued, type Resumed } from "./session.ts";
import { buildStart } from "./start.ts";
import { dealtCodes, worldHash, type World } from "./world.ts";

// What the standalone briefing chose: the scenario, the difficulty, each seat's deck as it was dealt (so editing a deck
// later does not move a game in progress) and the Ring-bearer slot. Play again picks the same decks by id, as they are now.
// `progression` is set on a game dealt from a progression (docs/brief.md, Progression): the progression and the step whose pool held the decks. It is the run's tag.
const standaloneLoadoutSchema = dealtLoadoutSchema.extend({ progression: z.strictObject({ id: z.string().min(1), step: z.string().min(1) }).optional() });
export type StandaloneLoadout = z.infer<typeof standaloneLoadoutSchema>;

// How a finished game ended. A win carries its score (lower is better); a loss carries the engine's reason. `report` is the game's
// details (report.ts), written when the outcome is left: the open game is dropped then, so History reopens the game with them. A game
// finished before they were kept has none.
// `mirror`: the boons each seat's Mirror log held at the end of The Mirror of Galadriel, for the Villain objective it was played against (alep.the-mirror-of-galadriel-earning-a-boon): the next briefing of the scenario reads it (src/campaign/alep-standalone/mirror-log.ts).
export type MirrorResult = { villain: string; log: string[][] };
export type StandaloneResult = ({ outcome: "won"; score: ScenarioScore } | { outcome: "lost"; reason: string | null; rounds: number }) & { report?: GameReport; mirror?: MirrorResult };

const lineSchema = z.strictObject({ label: z.string(), value: z.string() });
const reportSchema = z.strictObject({
  ended: z.string(),
  stage: z.strictObject({ title: z.string(), detail: z.string().nullable() }).nullable(),
  seats: z.array(z.strictObject({ label: z.string(), threat: z.string(), heroes: z.array(z.strictObject({ name: z.string(), words: z.string(), destroyed: z.boolean() })) })),
  victory: z.array(z.string()),
  score: z.array(lineSchema).nullable(),
  lossReason: z.string().nullable(),
});

const mirrorSchema = z.strictObject({ villain: z.string(), log: z.array(z.array(z.string())) });
const resultSchema = z.discriminatedUnion("outcome", [
  z.strictObject({ outcome: z.literal("won"), score: z.strictObject({ rounds: z.number().int(), victoryPoints: z.number().int(), score: z.number().int() }), report: reportSchema.optional(), mirror: mirrorSchema.optional() }),
  z.strictObject({ outcome: z.literal("lost"), reason: z.string().nullable(), rounds: z.number().int(), report: reportSchema.optional(), mirror: mirrorSchema.optional() }),
]);

// One standalone game: one deal of one scenario. `active` is the open game (the seed and the intents, never the table);
// `result` is set when it ends. With neither, the open game was dropped (it did not read at all).
export type StandaloneGame = {
  id: string;
  campaignId: string;
  scenarioId: string;
  seatCount: 1 | 2;
  // Null only when the stored loadout no longer reads: the game cannot be resumed or dealt again.
  loadout: StandaloneLoadout | null;
  active: ActiveScenario | null;
  result: StandaloneResult | null;
};

// A game as the lists show it: the open game is its engine version, data hash and world, never its intents (a list row does not parse a long game).
// `needsChoice` is set by the store's list (needsChoiceBeforeOpen) on an open game that will ask for a choice when it opens: the row is as it was stored.
export type ListedStandalone = Omit<StandaloneGame, "active"> & { active: Pick<ActiveScenario, "engineVersion" | "dataHash" | "world"> | null; needsChoice?: true; ended?: "won" | "lost" };

export type StandaloneStatus = "playing" | "needsChoice" | "won" | "lost" | "dropped";

export function standaloneStatus(game: ListedStandalone): StandaloneStatus {
  if (game.result) return game.result.outcome;
  if (!game.active || !game.loadout) return "dropped";
  return game.needsChoice ? "needsChoice" : "playing";
}

// Whether the game is still open: playing, or waiting for the player to continue it or restart it.
// How a game that is over and was never left stands (the list reads `ended` from its open game, replay.ts): History words it by that result, as it will read once the outcome is left.
export function unsettledOutcome(game: ListedStandalone): "won" | "lost" | null {
  return game.result == null && game.active != null && !game.needsChoice ? (game.ended ?? null) : null;
}

export function isOpenStatus(status: StandaloneStatus): boolean {
  return status === "playing" || status === "needsChoice";
}

export function parseStandaloneLoadout(value: unknown): StandaloneLoadout | null {
  const parsed = standaloneLoadoutSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

// A stored result whose report no longer reads keeps its outcome: the report is only shown, never played from.
export function parseStandaloneResult(value: unknown): StandaloneResult | null {
  if (value == null) return null;
  const parsed = resultSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  if (typeof value !== "object" || !("report" in value)) return null;
  const { report: _dropped, ...rest } = value;
  const bare = resultSchema.safeParse(rest);
  return bare.success ? bare.data : null;
}

// The open game as stored, or null when it does not read: it is only a cache of the intents.
export function parseStandaloneActive(value: unknown): ActiveScenario | null {
  try {
    return parseActive(value);
  } catch {
    return null;
  }
}

// `pool`: the packs of a progression's step. With it the briefing refuses a deck that brings a card no pack of the pool prints (src/campaign/progression/pool.ts);
// without it the deal is as it always was. A game that is resumed or restarted is not held to a pool again: its decks were checked when it was dealt.
export type StandaloneInput = LoadoutInput & { difficulty: StandaloneLoadout["difficulty"]; startingResources?: StandaloneLoadout["startingResources"]; pool?: ReadonlySet<string> | undefined };

export type StandaloneBriefing = { problems: Problem[]; needsRingBearer: boolean; dealable: boolean };

// The briefing and the seats it would deal, from one pass over the loadout.
function plan(input: StandaloneInput): { briefing: StandaloneBriefing; seats: LoadoutSeat[] } {
  const needsRingBearer = needsRingBearerSlot(input.world, input.seats[0]);
  const { problems, loadout } = loadoutProblems(input, []);
  const { world } = input;
  const packsOf: PacksOf = (code) => world.packs?.get(code);
  const gate = input.pool ? poolProblems(loadout, input.pool, packsOf, (code) => world.cards.get(code)?.name ?? code) : [];
  const all = [...comingSoonProblems(input.world), ...difficultyProblems(input.world, input.difficulty, input.startingResources), ...problems, ...gate];
  return { briefing: { problems: all, needsRingBearer, dealable: all.length === 0 }, seats: loadout };
}

// The briefing of a standalone game: the same deck and saga checks as a campaign deal, with no Campaign Setup Checklist
// (no log to match, no fallen hero, no penalty, no pool), and only a scenario whose dealt cards are all automated.
export function standaloneBriefing(input: StandaloneInput): StandaloneBriefing {
  return plan(input).briefing;
}

function inputOf(world: World, seatCount: 1 | 2, loadout: StandaloneLoadout): StandaloneInput {
  return { world, seatCount, seats: loadout.seats, ringBearer: loadout.ringBearer, difficulty: loadout.difficulty, ...(loadout.startingResources !== undefined ? { startingResources: loadout.startingResources } : {}) };
}

function startOf(world: World, seatCount: 1 | 2, loadout: StandaloneLoadout, seats: readonly LoadoutSeat[], seed: number): StartScenario {
  return buildStart({ campaign: world.campaign, scenario: world.scenario, seatCount, seed, threatModifier: 0, seats, difficulty: loadout.difficulty, ...(loadout.startingResources !== undefined ? { startingResources: loadout.startingResources } : {}), effects: world.effects, mode: "standalone" });
}

// The opening state of a standalone game: the scenario's piles and the quest card's Setup, The One Ring on the
// Ring-bearer, the heroes' printed threat with no penalty, and the saved decks as they are. Throws when the briefing
// refuses the loadout, so a caller cannot deal one.
export function standaloneStart(world: World, seatCount: 1 | 2, loadout: StandaloneLoadout, seed: number): StartScenario {
  const { briefing, seats } = plan(inputOf(world, seatCount, loadout));
  if (!briefing.dealable) throw new Error(briefing.problems.map((problem) => problem.message).join(" "));
  return startOf(world, seatCount, loadout, seats, seed);
}

export type StandaloneDeal = { ok: true; game: StandaloneGame } | { ok: false; briefing: StandaloneBriefing };

// Deals a standalone game from a loadout. `gate` holds the decks to a pool (the briefing's refusal); without one the deal is as it always was.
function deal(id: string, world: World, seatCount: 1 | 2, loadout: StandaloneLoadout, seed: number, startedAt: number | undefined, gate: ReadonlySet<string> | undefined): StandaloneDeal {
  const { briefing, seats } = plan({ ...inputOf(world, seatCount, loadout), pool: gate });
  if (!briefing.dealable) return { ok: false, briefing };
  const start = startOf(world, seatCount, loadout, seats, seed);
  return { ok: true, game: { id, campaignId: world.campaign.id, scenarioId: loadout.scenarioId, seatCount, loadout, active: beginActive(start, worldHash(world, dealtCodes(loadout)), startedAt), result: null } };
}

// Deals a new standalone game with its own id. `startedAt` is when it was dealt, which a run reads as its start. The caller writes it.
// A loadout with a `progression` tag is dealt only with the `pool` of its step: without one every card is outside it, so the deal is refused.
export function dealStandalone(id: string, world: World, seatCount: 1 | 2, loadout: StandaloneLoadout, seed: number, startedAt?: number, pool?: ReadonlySet<string>): StandaloneDeal {
  return deal(id, world, seatCount, loadout, seed, startedAt, pool ?? (loadout.progression ? new Set<string>() : undefined));
}

// Replays the open game. One from another engine version or data hash is not rebuilt; the table asks for a choice (continueStandalone, restartStandalone).
export function resumeStandalone(game: StandaloneGame, world: World, observe?: ReplayObserver): Resumed {
  const { loadout } = game;
  return resumeFrom(game.active, startOfStandalone(game, world), world, worldHash(world, dealtCodes(loadout)), observe, game.seatCount);
}

// The opening state a standalone game replays from, by seed: null with no loadout. The play facts' replay starts from it too (play-facts-job.ts).
export function startOfStandalone(game: Pick<StandaloneGame, "loadout" | "seatCount">, world: World): ((seed: number) => StartScenario) | null {
  const { loadout } = game;
  return loadout ? (seed) => standaloneStart(world, game.seatCount, loadout, seed) : null;
}

// Drops the open game and keeps the row, its loadout and any result.
export function dropStandalone(game: StandaloneGame): StandaloneGame {
  return { ...game, active: null };
}

// Continue: the open game rebased onto its checkpoint when it has one that passes the check, otherwise replayed on the current rules as far as its intents
// are accepted, stamped with what it now plays on (session.ts, continueFrom). The caller writes the game it gets back.
export function continueStandalone(game: StandaloneGame, world: World, checkpoint: Checkpoint | null = null): Continued<StandaloneGame> {
  const { loadout } = game;
  return continueFrom(game, loadout ? (seed) => standaloneStart(world, game.seatCount, loadout, seed) : null, world, worldHash(world, dealtCodes(loadout)), checkpoint, game.seatCount);
}

// Restart: deals the same game again with its stored loadout and a new seed. The row, its id and its loadout stay. A game of a progression is not held to its pool again: its decks were checked when it was dealt.
export function restartStandalone(game: StandaloneGame, world: World, seed: number, startedAt?: number): StandaloneDeal | { ok: false; briefing: null } {
  return game.loadout ? deal(game.id, world, game.seatCount, game.loadout, seed, startedAt, undefined) : { ok: false, briefing: null };
}

/** How a state ended, or null while the game is on: a loss with its reason and the rounds played, or a win with its score. */
export function standaloneResultOf(world: World, state: ScenarioState): StandaloneResult | null {
  const mirror = mirrorLogOf(state);
  if (state.lost) return { outcome: "lost", reason: state.lossReason, rounds: completedRounds(state), ...mirror };
  if (resolutionResult(state) == null) return null;
  return { outcome: "won", score: scoreOf(state, world.cards), ...mirror };
}

/** The Mirror logs a game of The Mirror of Galadriel ends with, kept with the result, so a boon earned in a lost game stays (the next briefing reads them). An online game keeps them in its run's `setup` (screens/data/online-run.ts). */
export function mirrorLogOf(state: ScenarioState): { mirror?: MirrorResult } {
  const villain = state.mirror?.modules.villain;
  const code = villain ? state.cards[villain]?.code : undefined;
  const log = state.mirror?.log;
  return code && log && log.some((boons) => boons.length > 0) ? { mirror: { villain: code, log: log.map((boons) => [...boons]) } } : {};
}

// Ends the open game. A loss records the reason and the rounds completed; a win records its score. With no campaign card
// there is nothing to choose: the won state settles at once. A game still in play is returned unchanged.
export function finishStandalone(game: StandaloneGame, world: World, state: ScenarioState): StandaloneGame {
  const result = standaloneResultOf(world, state);
  return result == null ? game : { ...game, active: null, result };
}
