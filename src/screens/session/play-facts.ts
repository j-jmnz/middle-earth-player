// Runs the play facts' replay of a finished game (src/campaign/run-facts/play-facts-job.ts) after the first paint of its result screen, a few milliseconds a frame, and hands the
// facts to the run (data/run-facts.ts). The job is also queued with the run writes (data/pending-runs.ts), so History reading the runs, or the app leaving the foreground, finishes
// it at once and a run never lacks the facts its player's game gave. A job runs once for a run; a result screen shown again, or hidden and shown, starts none more.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { HeroReader } from "../../campaign/feats/run-checks";
import type { FactsJob } from "../../campaign/run-facts/play-facts-job";
import { afterPaint } from "../nav/after-paint";
import { markLanded } from "../data/feat-news";
import { awardFeats, previewFeats, type PendingRun } from "../data/feat-store";
import { queueRun } from "../data/pending-runs";
import { factsForgotten, factsOfRun, onFactsForgotten, rememberFacts, wantFacts } from "../data/run-facts";
import { flushRunsOnLeave } from "./flush-runs-on-leave";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// The ms a frame spends replaying: under the 6 ms a frame of expensive work may take (.claude/rules/code-standards.md, Rendering).
const SLICE_MS = 4;

// The runs a job is under way for: a second ask for the same run starts nothing.
const under = new Set<string>();

/** Whether a job for this run is under way (or its facts are known): a caller has nothing to start. */
export function factsStarted(runId: string): boolean {
  return under.has(runId) || factsOfRun(runId) != null;
}

/**
 * Starts the replay for `runId`: `make` builds the job (the opening of the game: heavy, so it runs in the first slice) and the slices follow, one a frame. Returns the cancel of the frames; a cancelled
 * job stays queued and is finished by the next flush. A game the player took back (`forgetFacts`) gives no facts: its replay stops, and the next end of the game starts a new one. When the replay ends the judge runs again
 * (data/feat-store.ts), so a feat of the game's facts is earned when they land; a game with none (rebased onto a checkpoint) is judged too, on its run alone. `preview` builds the run of a game
 * that is not written yet, with the campaign log its write will leave, for the feats it would earn.
 */
export function startPlayFacts<TRun>(user: Db<TRun>, runId: string, make: () => FactsJob | null, hero: HeroReader, preview?: () => PendingRun | null): () => void {
  if (factsStarted(runId)) return () => undefined;
  wantFacts(runId);
  under.add(runId);
  let job: FactsJob | null | undefined;
  let finished = false;
  const open = (): FactsJob | null => {
    job ??= make();
    return job;
  };
  // The game was taken back (Undo): this replay ends with nothing, its queued job does nothing, and a second end of the game starts a fresh replay.
  onFactsForgotten(runId, () => {
    finished = true;
    under.delete(runId);
    stop();
  });
  let frame = 0;
  let cancelStart = (): void => undefined;
  const stop = (): void => {
    cancelStart();
    cancelAnimationFrame(frame);
  };
  const finish = (): void => {
    if (finished) return;
    finished = true;
    under.delete(runId);
    const facts = job?.facts() ?? null;
    if (facts && !factsForgotten(runId)) rememberFacts(user, runId, facts);
    // A game taken back has no run left to judge; the pass reads the runs that are there.
    if (factsForgotten(runId)) return;
    awardFeats(user, hero, runId);
    // A win is written when its screen is left: the feats its run will earn are told from the run the screen builds (feat-store.ts, `previewFeats`).
    const pending = preview?.();
    if (pending) previewFeats(user, hero, pending);
    markLanded(runId);
  };
  // The run's own queue: a read of the runs, or the app leaving the foreground, runs the rest of the replay now.
  queueRun(() => {
    if (finished) return;
    if (!factsForgotten(runId)) open()?.advance(Infinity);
    finish();
  });
  flushRunsOnLeave();
  const slice = (): void => {
    if (finished) return;
    const current = factsForgotten(runId) ? null : open();
    if (!current || current.advance(SLICE_MS)) finish();
    else frame = requestAnimationFrame(slice);
  };
  cancelStart = afterPaint(slice);
  return stop;
}
