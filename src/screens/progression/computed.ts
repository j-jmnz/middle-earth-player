// The collections the progressions compute (docs/brief.md, Progression): each progression's pool at its current step, pushed into the collection store whenever the progressions, the run records or
// the fan-made switch change. Never saved. A deck list that names `progressionCollectionId(id)` reads it through `collectionOf` (src/screens/collection/collections.ts).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { type JudgedRun } from "../../campaign/progression/judge";
import { progressionPath } from "../../campaign/progression/paths";
import { progressionCollection } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import { collectionPacks } from "../collection/sets";
import { collectionStore } from "../collection/store";
import type { SavedCollection } from "../collection/collections";
import { fanMadeShown } from "../data/fan-made";
import { listWonRuns } from "../data/progression-data";
import { progressionStore } from "../data/progression-store";
import { onRunsChanged } from "../data/runs-changed";
import { progressionProgress } from "./progress";

/** Whether fan-made content is on for the progressions: the build offers it and the active collection has a fan-made set on (docs/brief.md, Fan-made content). */
export function fanMadeOn(): boolean {
  const { collections, active } = collectionStore.getState();
  return fanMadeShown() && (collections.find((item) => item.id === active)?.fanMadeOn.length ?? 0) > 0;
}

/** The pool of each progression at the step it has reached. A progression whose path the data does not hold has none (its deck list reads the active collection). */
export function computedCollections(progressions: readonly Progression[], wins: readonly JudgedRun[], fanMade: boolean, universe: Iterable<string>): SavedCollection[] {
  const packs = [...universe];
  return progressions.flatMap((progression) => {
    try {
      const path = progressionPath(progression.path);
      const progress = progressionProgress(progression, path, wins, fanMade);
      return [progressionCollection(progression, path, progress.poolStep, progression.sagas, fanMade, packs)];
    } catch {
      return [];
    }
  });
}

/**
 * Keeps the collection store's computed collections current: now, and again after a change of the progressions, of a run, or of the fan-made switch. Returns the unsubscribe.
 * Bind the progressions first (bindProgressions), so the first answer holds them.
 */
export function startProgressionCollections<TRun>(user: BaseSQLiteDatabase<"sync", TRun>): () => void {
  let fanMade = fanMadeOn();
  const refresh = (): void => {
    const { progressions } = progressionStore.getState();
    // No progression, no read of the run records: a player without one pays nothing.
    const next = progressions.length === 0 ? [] : computedCollections(progressions, listWonRuns(user, false), fanMade, collectionPacks());
    const held = collectionStore.getState().computed;
    if (next.length === 0 && held.length === 0) return;
    collectionStore.getState().setComputed(next);
  };
  refresh();
  const stopRow = progressionStore.subscribe((state, previous) => {
    if (state.progressions !== previous.progressions) refresh();
  });
  const stopRuns = onRunsChanged(refresh);
  const stopCollection = collectionStore.subscribe(() => {
    const now = fanMadeOn();
    if (now === fanMade) return;
    fanMade = now;
    refresh();
  });
  return () => {
    stopRow();
    stopRuns();
    stopCollection();
  };
}
