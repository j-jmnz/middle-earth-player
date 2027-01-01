import { readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { applyResolution, emptyLog, type CampaignLog } from "../../src/campaign/log.ts";
import { isPlayable } from "../../src/campaign/playable.ts";
import { runOf } from "../../src/campaign/runs.ts";
import { completedRounds, scoreOf } from "../../src/campaign/score.ts";
import { campaignPath, nextStep, type PathNode } from "../../src/campaign/path.ts";
import { tableDigest } from "../../src/campaign/digest.ts";
import { beginActive, recordIntent, replay } from "../../src/campaign/replay.ts";
import { factsFold, readPlayFacts, type PlayFacts } from "../../src/campaign/run-facts/play-facts.ts";
import { resolutionResult } from "../../src/rules/setup/resolution.ts";
import { xpAwarded } from "../../src/campaign/xp.ts";
import type { AnyScenarioData, CampaignData } from "../../src/catalog/scenario-data.ts";
import type { PrintedCard } from "../../src/rules/core/printed.ts";
import { expectOk } from "../../src/rules/core/test-fixture.ts";
import type { Cause } from "../../src/rules/core/cause.ts";
import type { EngineStep } from "../../src/rules/core/intents.ts";
import { reduce, startScenario, type ReduceContext, type ScenarioState } from "../../src/rules/engine/reduce.ts";
import { ENGINE_VERSION } from "../../src/rules/engine/version.ts";

import { causeProblems, NUMBER_STEPS } from "./cause-check.ts";
import { ownCodes, unreachedRecords, whileRecording, writeUnreached } from "./reached.ts";
import { observing, type CampaignGoldenBase, type PlayedGame } from "./game-kit.ts";
import { goldensMovedHint } from "./golden-moved.ts";
import { GOLDEN_PINS } from "./golden-pins.ts";
import { endOf, goldenText } from "../../scripts/game/golden-file.ts";
import { nextPartId, nextPartStatus, nextStepKind } from "./next-part.ts";
import { NO_COPY_LIMITS } from "../../src/campaign/wilderland.ts";

// Test helper. The suite every campaign scenario's golden test (src/campaign/scenarios/<scenario-id>/golden.test.ts) registers: the
// snapshot of the games, the opening, the cause of every number (the scenario's own records among them), a golden replayed from its
// save, the won loop (the Resolution, the XP, the next part on the campaign path) and the lost loop (nothing is written). The scenario
// passes its opening assertions, its expected XP and its own checks. Each golden is played once, here.
// A scenario of a cycle (`standalone: true`) has no Campaign Mode: its won loop checks the score and that nothing is earned (no Resolution, no XP, no next
// part), and its lost loop the loss; the rest of the suite is the same.

export type SuiteWorld = { cards: Map<string, PrintedCard>; ctx: ReduceContext };
export type SuiteGolden<D extends string> = CampaignGoldenBase & { name: string; decks: D; outcome: "won" | "lost"; lossReason?: string };

export type WonGame<G> = { state: ScenarioState; golden: G; world: SuiteWorld; log: CampaignLog; path: readonly PathNode[] };

export type GoldenSuiteSpec<G extends SuiteGolden<D>, D extends string, P extends PlayedGame = PlayedGame> = {
  /** The scenario's name, as the suite's title reads it. */
  title: string;
  /** The golden.json beside the test: `new URL("./golden.json", import.meta.url).pathname`. */
  file: string;
  campaign: CampaignData;
  scenario: AnyScenarioData;
  /** The scenario belongs to a cycle: no campaign card, no log, no XP, no next part. */
  standalone?: true;
  goldens: readonly G[];
  world: (decks: D) => Promise<SuiteWorld>;
  play: (golden: G, ctx: ReduceContext) => P;
  /** The Setup's questions: the option each takes (the first by default) and how many it may ask (40). */
  pick?: (options: readonly string[]) => string;
  guard?: number;
  /** The opening test's title and what it asserts of the game started and its Setup played. */
  opening: { title: string; check: (state: ScenarioState, golden: G, world: SuiteWorld) => void };
  /** The tail of each won test's title, after the golden's name. */
  wins: string | ((golden: G) => string);
  /** What a won game shows before its Resolution runs (the stage it ended on, the cards it earned). */
  won: (state: ScenarioState, golden: G, world: SuiteWorld) => void;
  /** The XP the campaign card's list awards, counted from the final state (absent in a campaign without XP). */
  expectedXp?: (state: ScenarioState, golden: G, world: SuiteWorld) => number;
  /** The log the Resolution is written onto: the earlier parts completed, or this one when it must carry more (the pool). */
  before?: (golden: G, game: P) => CampaignLog;
  /** What a lost game shows besides nothing being written. */
  lost?: (state: ScenarioState, golden: G, world: SuiteWorld, game: P) => void;
  /** The cause test's title when it says more, and what it also checks of each game. */
  causeTitle?: string;
  cause?: (game: P, golden: G) => void;
  /** What the log and the path show once the Resolution is written. */
  afterWin?: (won: WonGame<G>) => void;
  /** The scenario's own tests, registered after the cause test. */
  checks?: (suite: { game: (golden: G) => P; world: (golden: G) => SuiteWorld; opened: (golden: G) => ScenarioState }) => void;
};

/** The causes of the number-changing steps that name a record of the scenario's own cards (its campaign card, quest cards, encounter cards and the cards its campaign card places, A Heavy Burden). */
export function ownCauses(scenario: AnyScenarioData, steps: readonly EngineStep[]): Cause[] {
  const own = ownCodes(scenario);
  return steps
    .filter((step) => NUMBER_STEPS.has(step.kind))
    .map((step) => (step as { cause: Cause }).cause)
    .filter((cause) => "effect" in cause && own.has(cause.effect.split(":")[0] ?? ""));
}

/** Expects the game, saved as its intents (src/campaign/replay.ts) and read back as JSON, to replay to the state it was played to. */
export function expectReplays(game: Pick<PlayedGame, "start" | "intents" | "state">, ctx: ReduceContext): void {
  const HASH = 7;
  let active = beginActive(game.start, HASH);
  for (const intent of [{ type: "Keep" } as const, ...game.intents]) active = recordIntent(active, intent);
  const replayed = replay(JSON.parse(JSON.stringify(active)), game.start, HASH, ctx);
  expect(replayed.ok).toBe(true);
  if (replayed.ok) expect(replayed.state).toEqual(game.state);
}

/** The log of a campaign whose parts before this scenario were won (nothing else written). */
export function logBefore(campaign: CampaignData, scenario: AnyScenarioData, seatCount: 1 | 2): CampaignLog {
  return { ...emptyLog(seatCount), completed: campaign.scenarios.slice(0, campaign.scenarios.indexOf(scenario.id)) };
}

/** The digest of the table after each intent of a played game: the ones the player collected, or, for a game built by hand that did not, a replay of its intents. */
export function checksOf(game: Pick<PlayedGame, "kept" | "intents" | "checks">, ctx: ReduceContext): number[] {
  if (game.checks) return game.checks;
  let state = game.kept;
  return game.intents.map((intent) => {
    state = expectOk(reduce(state, intent, ctx)).state;
    return tableDigest(state);
  });
}

// The record a standalone game writes when it ends (src/campaign/runs.ts): no campaign, the cycle as its box, nothing earned.
function standaloneRun(spec: { campaign: CampaignData }, state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>) {
  return runOf({ id: "run-1", kind: "standalone", refId: "game-1", campaignId: null, box: spec.campaign.id, state, cards, heroes: [["q1", "q2", "q3"]], reward: null, startedAt: 100, endedAt: 200, activeMs: null, engineVersion: ENGINE_VERSION });
}

/**
 * The rows of a scenario's golden.json, one for each golden: what the spec says, its `intents`, `checks` (the digest of the table after each intent,
 * src/campaign/digest.ts: they move only when a change reaches this scenario's games) and `end` (the result and a hash of the whole final state); the
 * state itself only for the goldens in golden-pins.ts. Every golden test builds its rows here. It fails on a pin that names no golden of the scenario,
 * and on a write that stores a pinned state while a game of the file moves in the same write: pinning a golden must not accept an engine move nobody
 * looked at (`pnpm game moved`, `pnpm game diff`). `GOLDEN_ACCEPT_MOVE=1` allows the one write once the move is accepted.
 */
export function goldenRows<G extends { name: string }>(spec: { scenarioId: string; file: string; goldens: readonly G[]; played: (golden: G) => (Pick<PlayedGame, "kept" | "intents" | "checks" | "state">) | undefined; ctx: (golden: G) => ReduceContext }): Record<string, unknown>[] {
  const pins = GOLDEN_PINS[spec.scenarioId] ?? [];
  expect(pins.filter((name) => !spec.goldens.some((golden) => golden.name === name)), "names in test/harness/golden-pins.ts that are no golden of this scenario").toEqual([]);
  const rows = spec.goldens.map((golden) => {
    const played = spec.played(golden);
    return {
      ...golden,
      intents: played?.intents,
      checks: played ? checksOf(played, spec.ctx(golden)) : undefined,
      end: played ? endOf(played.state) : undefined,
      state: played && pins.includes(golden.name) ? played.state : undefined,
    } as Record<string, unknown>;
  });
  refuseMovedPin(spec.scenarioId, spec.file, rows);
  return rows;
}

// A pinned state written beside a moved game: the stored rows are read back and the two are compared on what a move changes.
function refuseMovedPin(scenarioId: string, file: string, rows: readonly Record<string, unknown>[]): void {
  if (process.env.GOLDEN_ACCEPT_MOVE) return;
  let stored: Record<string, unknown>[];
  try {
    stored = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>[];
  } catch {
    return;
  }
  const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
  const key = (row: Record<string, unknown>, at: number): string => String(row.name ?? `seed ${String(row.seed)} row ${at + 1}`);
  const before = new Map(stored.map((row, at) => [key(row, at), row] as const));
  const moved = rows.filter((row, at) => {
    const was = before.get(key(row, at));
    return was !== undefined && (!same(was.intents, row.intents) || !same(was.checks, row.checks) || !same(was.end, row.end));
  });
  const stateChanged = rows.some((row, at) => row.state !== undefined && !same(before.get(key(row, at))?.state, row.state));
  if (moved.length > 0 && stateChanged) throw new Error(`${scenarioId}/golden.json: this write stores a pinned state while ${moved.length} golden(s) move (${moved.map((row) => String(row.name ?? row.seed)).slice(0, 3).join("; ")}). Settle the move first (\`pnpm game moved\`, \`pnpm game diff <scenario-id>/<n> --base <ref>\`), or set GOLDEN_ACCEPT_MOVE=1 for this one write.`);
}

export function goldenSuite<G extends SuiteGolden<D>, D extends string, P extends PlayedGame = PlayedGame>(spec: GoldenSuiteSpec<G, D, P>): void {
  const worlds = new Map<D, SuiteWorld>();
  const games = new Map<string, P>();
  // The play facts of each golden, folded by the one play (game-kit.ts, `observing`), and the number of intents the fold saw.
  const facts = new Map<string, { fold: ReturnType<typeof factsFold>; facts: PlayFacts; seen: number }>();
  const index = spec.campaign.scenarios.indexOf(spec.scenario.id);

  beforeAll(async () => {
    // A recorder notes each record the games resolve (reached.ts); the list of the records none does is written for `pnpm test scenario`. It changes nothing a game does.
    const reached = new Set<string>();
    for (const golden of spec.goldens) {
      // The checklist reads the cards of the world it deals for.
      const world = await spec.world(golden.decks);
      worlds.set(golden.decks, world);
      const fold = factsFold(world.ctx.cards);
      let seen = 0;
      const played = whileRecording(() =>
        observing(
          (before, after, steps, intent) => {
            seen += 1;
            fold.observe(before, after, steps, intent);
          },
          () => spec.play(golden, world.ctx),
        ),
      );
      for (const id of played.reached) reached.add(id);
      games.set(golden.name, played.value);
      facts.set(golden.name, { fold, facts: fold.facts(), seen });
    }
    const effects = [...worlds.values()].flatMap((world) => world.ctx.effects);
    writeUnreached(spec.scenario.id, unreachedRecords(effects, ownCodes(spec.scenario), reached));
  }, 240_000);

  const game = (golden: G): P => games.get(golden.name)!;
  const worldOf = (golden: G): SuiteWorld => worlds.get(golden.decks)!;

  // The opening: the game started and the Setup played, every question answered. Played once per golden: the opening check
  // and a scenario's checks read it many times, and a state is never changed after the reducer returns it.
  const openings = new Map<string, ScenarioState>();
  function opened(golden: G): ScenarioState {
    const known = openings.get(golden.name);
    if (known) return known;
    const state = playOpening(golden);
    openings.set(golden.name, state);
    return state;
  }

  function playOpening(golden: G): ScenarioState {
    const { ctx } = worldOf(golden);
    let state = startScenario(game(golden).start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    for (let guard = 0; guard < (spec.guard ?? 40) && state.window?.kind === "choose"; guard += 1) {
      const options = state.window.options;
      state = expectOk(reduce(state, { type: "Choose", optionId: spec.pick ? spec.pick(options) : (options[0] ?? "") }, ctx)).state;
    }
    return state;
  }

  describe(`golden: a whole game of ${spec.title}`, () => {
    if (spec.standalone) {
      it("is a part of its cycle with no campaign card, and is playable", () => {
        expect(spec.campaign.kind).toBe("cycle");
        expect(index).toBeGreaterThanOrEqual(0);
        expect(spec.scenario.campaignCard).toBeUndefined();
        expect(isPlayable(spec.scenario.id)).toBe(true);
      });
    }

    it("plays the same intents to the same state on fixed seeds", async () => {
      const out = goldenRows({ scenarioId: spec.scenario.id, file: spec.file, goldens: spec.goldens, played: (golden) => games.get(golden.name), ctx: (golden) => worlds.get(golden.decks)!.ctx });
      await expect(goldenText(out)).toMatchFileSnapshot(spec.file, goldensMovedHint(spec.file, spec.scenario.id, out));
      // A later part reads the pinned states back from golden.json in place of playing the games again (test/harness/golden-state.ts).
      for (const golden of spec.goldens) expect(JSON.parse(JSON.stringify(game(golden).state)), golden.name).toEqual(game(golden).state);
    });

    it(spec.opening.title, () => {
      for (const golden of spec.goldens) spec.opening.check(opened(golden), golden, worldOf(golden));
    });

    it(spec.causeTitle ?? "names a cause for every number a step changes", () => {
      for (const golden of spec.goldens) {
        expect(causeProblems(game(golden).steps), golden.name).toEqual([]);
        spec.cause?.(game(golden), golden);
      }
      // Across the goldens the scenario's own records move numbers too, not only the rules and the player cards.
      expect(ownCauses(spec.scenario, spec.goldens.flatMap((golden) => game(golden).steps)).length).toBeGreaterThan(0);
    });

    it("folds each golden to the play facts of a finished game, the same twice and as a stored run reads them", () => {
      // The facts a finished game gives its run (src/campaign/run-facts/play-facts.ts): the fold reads the steps and changes nothing. The suite folds them while the one play of each golden runs
      // (game-kit.ts, `observing`), so no game is played again for them; the fold over the slices of a replay is tested in play-facts-job.test.ts.
      for (const golden of spec.goldens) {
        const one = facts.get(golden.name);
        if (!one) throw new Error(`${spec.title}: no facts for ${golden.name}`);
        // A play that ran two games would fold both: the fold saw exactly the intents of the golden's own game.
        expect(one.seen, golden.name).toBe(game(golden).intents.length);
        expect(one.fold.facts(), golden.name).toEqual(one.facts);
        expect(readPlayFacts(JSON.parse(JSON.stringify(one.facts))), golden.name).toEqual(one.facts);
      }
    });

    // Plays one whole game again: up to about 4 s on a fast CI runner, so Vitest's 5 s limit is too short for a slow one.
    it("replays a golden from its save to the same final state", () => {
      // One golden is enough: the save holds plain intents and the reducer is deterministic, which the snapshot pins for every golden.
      const golden = spec.goldens[0];
      if (!golden) throw new Error(`${spec.title} has no golden`);
      expectReplays(game(golden), worldOf(golden).ctx);
    }, 60_000);

    spec.checks?.({ game, world: worldOf, opened });

    for (const golden of spec.goldens.filter((item) => item.outcome === "won")) {
      it(`${golden.name}: ${typeof spec.wins === "function" ? spec.wins(golden) : spec.wins}`, () => {
        const { state } = game(golden);
        const world = worldOf(golden);
        expect(state.lost).toBe(false);
        expect(state.stageCleared).toBe(true);
        expect(state.failure).toBeNull();
        expect(state.window).toBeNull();
        spec.won(state, golden, world);
        if (spec.standalone) {
          // The win settles at once with nothing earned, and is scored by the Learn to Play's system (ltp.scoring).
          expect(resolutionResult(state)).toEqual({ earned: [], fallen: [], captives: [] });
          expect(scoreOf(state, world.cards).rounds).toBe(completedRounds(state));
          expect(Number.isInteger(scoreOf(state, world.cards).score)).toBe(true);
          expect(spec.campaign.kind).toBe("cycle");
          expect(spec.campaign.scenarios[index]).toBe(spec.scenario.id);
          expect(Object.values(state.cards).some((card) => card.zone === "campaign")).toBe(false);
          expect(state.resolutionLog.xp).toBeUndefined();
          const score = scoreOf(state, world.cards);
          expect(standaloneRun(spec, state, world.cards), golden.name).toMatchObject({ result: "won", lossCause: null, rounds: score.rounds, score: score.score, reward: null, scenarioId: spec.scenario.id, seatCount: golden.seatCount });
          return;
        }
        const xp = spec.expectedXp?.(state, golden, world);
        if (xp != null) expect(state.resolutionLog.xp).toBe(xp);
        const earlier = spec.campaign.scenarios.slice(0, index);
        const before = spec.before ? spec.before(golden, game(golden)) : golden.after ? { ...emptyLog(golden.seatCount), completed: earlier } : emptyLog(golden.seatCount);
        const log = applyResolution(before, state.scenarioId, state, world.cards, NO_COPY_LIMITS);
        expect(log.completed).toEqual([...before.completed, spec.scenario.id]);
        if (xp != null) expect(log.xpGained[spec.scenario.id]).toBe(xpAwarded(xp));
        expect(log.modes).toEqual(golden.mode ? { [spec.scenario.id]: golden.mode } : {});
        // The part after this one is the one the path offers now: the log this Resolution writes onto a campaign that won the parts before it.
        const path = campaignPath(spec.campaign, {}, applyResolution(logBefore(spec.campaign, spec.scenario, golden.seatCount), state.scenarioId, state, world.cards, NO_COPY_LIMITS));
        // The last part of a campaign has none after it.
        const last = index + 1 >= spec.campaign.scenarios.length;
        expect(path.map((node) => node.status).slice(0, index + 2)).toEqual([...Array.from({ length: index + 1 }, () => "completed"), ...(last ? [] : [nextPartStatus(spec.campaign, spec.scenario.id)])]);
        // What the next tap offers: Begin on a playable next part, Coming soon on one that is not, nothing after the last.
        const step = nextStep(path, null);
        const expectedStep = nextStepKind(spec.campaign, spec.scenario.id);
        expect(step.kind === "finished" ? null : step.kind).toBe(expectedStep);
        if (step.kind !== "finished") expect(step.node.id).toBe(nextPartId(spec.campaign, spec.scenario.id));
        expect(path[index + 1]?.id).toBe(spec.campaign.scenarios[index + 1]);
        expect(spec.campaign.scenarios[index]).toBe(spec.scenario.id);
        spec.afterWin?.({ state, golden, world, log, path });
      });
    }

    for (const golden of spec.goldens.filter((item) => item.outcome === "lost")) {
      it(`${golden.name}: loses (${golden.lossReason}) and writes nothing`, () => {
        const { state } = game(golden);
        const { cards } = worldOf(golden);
        expect(state.lost).toBe(true);
        expect(state.lossReason).toContain(golden.lossReason);
        expect(state.failure).toBeNull();
        expect(state.resolutionLog.earned).toEqual([]);
        expect(state.resolutionLog.xp).toBeUndefined();
        if (spec.standalone) {
          // A lost standalone game ends with its reason and the rounds completed; there is no Resolution.
          expect(resolutionResult(state)).toBeNull();
          expect(standaloneRun(spec, state, cards), golden.name).toMatchObject({ result: "lost", lossCause: state.lossReason, score: null, reward: null });
          spec.lost?.(state, golden, worldOf(golden), game(golden));
          return;
        }
        const log = emptyLog(golden.seatCount);
        expect(applyResolution(log, state.scenarioId, state, cards, NO_COPY_LIMITS)).toBe(log);
        spec.lost?.(state, golden, worldOf(golden), game(golden));
      });
    }
  });
}
