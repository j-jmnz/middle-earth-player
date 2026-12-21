import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { MIRROR_SCENARIO, mirrorResultsOf } from "../../campaign/alep-standalone/mirror-log";
import { readRunSetup } from "../../campaign/run-facts/run-setup";
import { parseStandaloneResult, type MirrorResult } from "../../campaign/standalone";
import { flushRuns } from "./pending-runs";
import { runs, standaloneGames } from "./user-schema";

// user.db `standalone_games` and `runs`: the Mirror logs of the finished games of The Mirror of Galadriel, the newest first, for a briefing to start its logs from
// (src/campaign/alep-standalone/mirror-log.ts). It selects the columns it reads and no other scenario's rows. It writes the queued runs first, so call it from an effect or a handler, never during a render.
type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export function listMirrorResults<TRun>(user: UserDb<TRun>): MirrorResult[] {
  flushRuns();
  const games = user
    .select({ id: standaloneGames.id, scenarioId: standaloneGames.scenarioId, result: sql<unknown>`json_remove(${standaloneGames.result}, '$.report')`.mapWith(standaloneGames.result) })
    .from(standaloneGames)
    .where(and(eq(standaloneGames.scenarioId, MIRROR_SCENARIO), isNull(standaloneGames.archivedAt)))
    .orderBy(desc(standaloneGames.createdAt))
    .all()
    .map((row) => ({ id: row.id, scenarioId: row.scenarioId, result: parseStandaloneResult(row.result) }));
  const finished = user
    .select({ refId: runs.refId, scenarioId: runs.scenarioId, startedAt: runs.startedAt, endedAt: runs.endedAt, setup: runs.setup })
    .from(runs)
    .where(eq(runs.scenarioId, MIRROR_SCENARIO))
    .all()
    .map((row) => ({ refId: row.refId, scenarioId: row.scenarioId, startedAt: row.startedAt, endedAt: row.endedAt, setup: readRunSetup(row.setup) }));
  return mirrorResultsOf(games, finished);
}
