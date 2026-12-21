// The two places a run is written: a campaign scenario's end (the Resolution screen: a loss when it is closed, a win when it
// is confirmed) and a standalone game's end (its outcome screen). Both build the record from the engine's final state
// (src/campaign/runs.ts) and write it once; neither touches the campaign log.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { broughtCodes } from "../../campaign/progression/deal";
import { setupOf, type RunSetup } from "../../campaign/run-facts/run-setup";
import { campaignRunId, dealtHeroes, runOf, standaloneRunId, type RunRecord } from "../../campaign/runs";
import type { Save } from "../../campaign/save";
import { finish } from "../../campaign/session";
import type { StandaloneGame } from "../../campaign/standalone";
import type { World } from "../../campaign/world";
import { ENGINE_VERSION, isContinued } from "../../campaign/replay";
import type { ScenarioState } from "../../play/store/store";
import { boxOf } from "./campaign-data";
import { heroOfWorld, queueFeatAward, type PendingRun } from "./feat-store";
import { knownDecks } from "./known-decks";
import { factsOfRun } from "./run-facts";
import { queueRunReport } from "./run-reports";
import { writeRun } from "./run-store";
import { standaloneGames } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// How the game was dealt, from the loadout it kept (null when the game has none: a loadout that no longer reads).
export function setupOfLoadout(loadout: Pick<NonNullable<Save["loadout"]>, "difficulty" | "seats" | "modeCard" | "startingResources"> | null, world: World, own?: 0 | 1): RunSetup | null {
  return loadout ? setupOf({ difficulty: loadout.difficulty, startingResources: loadout.startingResources, modeCard: loadout.modeCard, seats: loadout.seats, known: knownDecks(), packs: world.packs, own }) : null;
}

/**
 * How a standalone game was dealt. A game dealt from a progression keeps its tag, and the packs of every card it brought (heroes, deck, loot, cards set
 * aside), which the judge holds to the pool again (src/campaign/progression/judge.ts); any other game is set up as `setupOfLoadout` says.
 */
export function setupOfStandalone(game: Pick<StandaloneGame, "loadout" | "seatCount">, world: World): RunSetup | null {
  const { loadout } = game;
  if (!loadout?.progression) return setupOfLoadout(loadout, world);
  const brought = broughtCodes({ world, seatCount: game.seatCount, seats: loadout.seats, ringBearer: loadout.ringBearer });
  return setupOf({ difficulty: loadout.difficulty, seats: loadout.seats.map((seat, index) => ({ ...seat, brought: brought[index] ?? [] })), known: knownDecks(), packs: world.packs, progression: loadout.progression });
}

/** The id of the run of a save's open scenario (`state.scenarioId` is its scenario), or null with none open: the one place it is built, so a write and a take-back name the same run. */
export function openRunId(save: Pick<Save, "id" | "active">, scenarioId: string): string | null {
  return save.active ? campaignRunId(save.id, scenarioId, save.active.seed, save.active.startedAt) : null;
}

/**
 * Writes the run of a campaign scenario that ended. `before` is the save as the scenario left it (its open scenario and its
 * loadout are what the run reads), `after` the save `finish` returned: a win's reward is what its log newly earned, and a scenario
 * already on the log was won before and earns nothing again. Returns the run, or null while the scenario is still going.
 */
export function recordCampaignRun<TRun>(user: UserDb<TRun>, before: Save, after: Save, world: World, state: ScenarioState, now: number = Date.now()): RunRecord | null {
  const run = campaignRunOf(before, after, world, state, now);
  if (run) recorded(user, run, world);
  return run;
}

/** The run `recordCampaignRun` writes, built and not written: the Resolution judges it before a win is confirmed (feat-store.ts, `previewFeats`). Null while the scenario is still going. */
export function campaignRunOf(before: Save, after: Save, world: World, state: ScenarioState, now: number = Date.now()): RunRecord | null {
  const { active, loadout } = before;
  const id = openRunId(before, state.scenarioId);
  if (!active || !loadout || id == null) return null;
  const fresh = !before.log.completed.includes(state.scenarioId) && after.log.completed.includes(state.scenarioId);
  return runOf({
    id,
    kind: "campaign",
    refId: before.id,
    campaignId: before.campaignId,
    box: boxOf(state.scenarioId)?.id ?? before.campaignId,
    state,
    cards: world.cards,
    heroes: dealtHeroes(loadout.seats, loadout.ringBearer),
    reward: fresh ? (after.log.earned[state.scenarioId] ?? []) : null,
    startedAt: active.startedAt ?? null,
    endedAt: now,
    activeMs: active.activeMs ?? null,
    engineVersion: ENGINE_VERSION,
    rebased: isContinued(active),
    setup: setupOfLoadout(loadout, world),
    play: factsOfRun(id),
  });
}

// The save as Confirm will leave it; a scenario whose log cannot be written yet (a choice of the Resolution is open) keeps the save as it is.
function finishedOrSame(before: Save, world: World, state: ScenarioState): Save {
  try {
    return finish(before, world, state);
  } catch {
    return before;
  }
}

/** The run a campaign Resolution will write and the log that write leaves (a win's scenario completed, its fallen heroes added), built and not written: the feats the win earns are judged on both. Null while the scenario is going. */
export function pendingCampaignRun(before: Save, world: World, state: ScenarioState): PendingRun | null {
  const after = finishedOrSame(before, world, state);
  const run = campaignRunOf(before, after, world, state);
  return run ? { run, log: after.log } : null;
}

// The run is written, and the judge runs on the runs in the run's own queue (feat-store.ts): the feats this run earns are rows when its deferred work is flushed.
export function recorded<TRun>(user: UserDb<TRun>, run: RunRecord, world: World): void {
  writeRun(user, run);
  // A signed-out player who shares their games has the run's report queued; it is built and sent later, when the app leaves the foreground (src/screens/stats/queue.ts).
  queueRunReport(user, run.id, run.backfilled);
  queueFeatAward(user, heroOfWorld(world), run.id);
}

/**
 * Writes the run of a standalone game that ended. Its start is when it was dealt. A finished game has no open scenario left, so the
 * outcome screen passes the foreground ms the table counted (`activeMs`) whether the game was continued across an update and when it was dealt; by default they are read from the game's own scenario.
 */
export function recordStandaloneRun<TRun>(
  user: UserDb<TRun>,
  game: StandaloneGame,
  world: World,
  state: ScenarioState,
  now: number = Date.now(),
  activeMs: number | null = game.active?.activeMs ?? null,
  rebased: boolean = game.active != null && isContinued(game.active),
  startedAt: number | null = game.active?.startedAt ?? null,
): RunRecord | null {
  const run = standaloneRunOf(user, game, world, state, now, activeMs, rebased, startedAt);
  if (run) recorded(user, run, world);
  return run;
}

/** The run `recordStandaloneRun` writes, built and not written (the outcome judges it before the game is left). */
export function standaloneRunOf<TRun>(user: UserDb<TRun>, game: StandaloneGame, world: World, state: ScenarioState, now: number = Date.now(), activeMs: number | null = game.active?.activeMs ?? null, rebased: boolean = game.active != null && isContinued(game.active), startedAt: number | null = game.active?.startedAt ?? null): RunRecord | null {
  const dealt = user.select({ createdAt: standaloneGames.createdAt }).from(standaloneGames).where(eq(standaloneGames.id, game.id)).get();
  return runOf({
    id: standaloneRunId(game.id),
    kind: "standalone",
    refId: game.id,
    campaignId: null,
    box: boxOf(game.scenarioId)?.id ?? game.campaignId,
    state,
    cards: world.cards,
    heroes: dealtHeroes(game.loadout?.seats ?? [], game.loadout?.ringBearer ?? null),
    reward: null,
    startedAt: startedAt ?? dealt?.createdAt ?? null,
    endedAt: now,
    activeMs,
    engineVersion: ENGINE_VERSION,
    rebased,
    setup: setupOfStandalone(game, world),
    play: factsOfRun(standaloneRunId(game.id)),
  });
}
