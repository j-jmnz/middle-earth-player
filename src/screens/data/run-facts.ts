// The play facts of a finished game (src/campaign/run-facts/play-facts.ts) on their way to its run. The fold runs after the Resolution's first paint (session/play-facts.ts) and
// keeps its result here, by run id; the run reads it when it is written, and a run already written is updated in place (the one column that is: a run is otherwise never
// rewritten). A fact set is only ever written to a run that has none. An Undo that takes the game back forgets the run's facts, since the game that finishes again may differ.
import { and, eq, isNull } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { PlayFacts } from "../../campaign/run-facts/play-facts";
import { runs } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// The facts of the games that ended in this session and have no run yet, or whose run took them: bounded, the oldest dropped first.
const KEPT = 16;
const kept = new Map<string, PlayFacts>();

/** The facts the fold gave for this run, or null. */
export function factsOfRun(runId: string): PlayFacts | null {
  return kept.get(runId) ?? null;
}

/** Keeps the facts of a run and writes them to its row when it has one without any. */
export function rememberFacts<TRun>(user: UserDb<TRun>, runId: string, facts: PlayFacts): void {
  kept.delete(runId);
  kept.set(runId, facts);
  for (const old of [...kept.keys()].slice(0, Math.max(0, kept.size - KEPT))) kept.delete(old);
  user.update(runs).set({ play: facts }).where(and(eq(runs.id, runId), isNull(runs.play))).run();
}

// The runs whose game was taken back while a replay for them may be under way: that replay's facts are not kept. A new replay for the run clears the mark.
const forgotten = new Set<string>();

// The replays under way, by run id: each is told when its game is taken back, so it stops and a second end of the game starts a fresh one (session/play-facts.ts).
const abandons = new Map<string, () => void>();

/** Registers what stops the replay under way for the run; it is called once, by `forgetFacts`. */
export function onFactsForgotten(runId: string, abandon: () => void): void {
  abandons.set(runId, abandon);
}

/** Drops the facts of a run, and the ones a replay under way would give: its game was taken back. The replay under way stops. */
export function forgetFacts(runId: string | null): void {
  if (runId == null) return;
  kept.delete(runId);
  const abandon = abandons.get(runId);
  abandons.delete(runId);
  abandon?.();
  forgotten.add(runId);
  for (const old of [...forgotten].slice(0, Math.max(0, forgotten.size - KEPT))) forgotten.delete(old);
}

/** Marks that a replay for the run starts now, so an earlier Undo no longer counts against it. */
export function wantFacts(runId: string): void {
  forgotten.delete(runId);
}

/** Whether the run's game was taken back since its replay began. */
export function factsForgotten(runId: string): boolean {
  return forgotten.has(runId);
}
