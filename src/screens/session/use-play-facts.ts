// Starts the play facts' replay of a game that has ended, from its result screen (the Resolution, a standalone game's outcome). It starts once the game is over, after the
// first paint, and is cancelled when the screen goes (play-facts.ts). `plan` says the run the game makes and how to replay it; it is read in the effect, never in a render.
import { useEffect, useEffectEvent } from "react";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { HeroReader } from "../../campaign/feats/run-checks";
import type { FactsJob } from "../../campaign/run-facts/play-facts-job";
import type { PendingRun } from "../data/feat-store";
import { startPlayFacts } from "./play-facts";

export type FactsPlan = { runId: string; job: () => FactsJob | null; hero: HeroReader; preview?: () => PendingRun | null };

export function usePlayFacts<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, over: boolean, plan: () => FactsPlan | null): void {
  const planned = useEffectEvent(plan);
  useEffect(() => {
    if (!over) return undefined;
    const next = planned();
    return next ? startPlayFacts(user, next.runId, next.job, next.hero, next.preview) : undefined;
  }, [user, over]);
}
