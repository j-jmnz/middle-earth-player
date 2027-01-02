// What the screens of a progression read from user.db beyond its own row (docs/brief.md, Progression): the won runs the judge reads, the games a progression dealt (which is its
// open game, its last seats and when it was played last), and the time each open playthrough was written, so the hub can put the journey played last on top. Only the columns a list
// reads are selected. The rules are in src/campaign/progression.
import { and, desc, eq, isNull, not, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { judgedRun, type JudgedRun } from "../../campaign/progression/judge";
import { parseSeatCount } from "../../campaign/save";
import { parseStandaloneLoadout } from "../../campaign/standalone";
import { flushRuns } from "../data/pending-runs";
import { runs, saves, standaloneGames } from "../data/user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** Every won run, as the judge reads it (a lost run counts for nothing, so it is not read). The queued runs are written first, unless `flush` is false (the work that runs when a run is written). */
export function listWonRuns<TRun>(user: UserDb<TRun>, flush: boolean = true): JudgedRun[] {
  if (flush) flushRuns();
  return user
    .select({ scenarioId: runs.scenarioId, result: runs.result, kind: runs.kind, campaignId: runs.campaignId, setup: runs.setup })
    .from(runs)
    .where(eq(runs.result, "won"))
    .all()
    .map(judgedRun);
}

/** What a progression's own games say: the one still open (its table is where Resume goes), the seats and heroes of the last one, and when the last one was dealt. */
export type ProgressionGames = {
  /** The game Resume opens: dealt from the progression, not archived, not given a result. The newest when there are several. */
  open: { id: string; scenarioId: string } | null;
  /** The id of the newest game: the briefing picks its seats, decks and difficulty again (`from`). Null before the first deal. */
  newest: string | null;
  /** The seat count and the heroes of each seat of the newest game, or null before the first deal. */
  last: { seats: 1 | 2; heroes: readonly (readonly string[])[] } | null;
  /** When the newest game was dealt (ms), or 0 before the first. */
  at: number;
};

const taggedWith = (id: string) => sql`json_extract(${standaloneGames.loadout}, '$.progression.id') = ${id}`;

/** The games a progression dealt, newest first, reduced to `ProgressionGames`. */
export function progressionGames<TRun>(user: UserDb<TRun>, id: string): ProgressionGames {
  const rows = user
    .select({ id: standaloneGames.id, scenarioId: standaloneGames.scenarioId, seatCount: standaloneGames.seatCount, loadout: standaloneGames.loadout, createdAt: standaloneGames.createdAt, hasActive: sql<number>`${standaloneGames.activeScenario} is not null`, hasResult: sql<number>`${standaloneGames.result} is not null` })
    .from(standaloneGames)
    .where(and(isNull(standaloneGames.archivedAt), taggedWith(id)))
    .orderBy(desc(standaloneGames.createdAt))
    .all();
  const newest = rows[0];
  const open = rows.find((row) => row.hasActive === 1 && row.hasResult === 0);
  const loadout = newest ? parseStandaloneLoadout(newest.loadout) : null;
  return {
    open: open ? { id: open.id, scenarioId: open.scenarioId } : null,
    newest: newest?.id ?? null,
    last: newest && loadout ? { seats: parseSeatCount(newest.seatCount), heroes: loadout.seats.map((seat) => seat.heroes) } : null,
    at: newest?.createdAt ?? 0,
  };
}

/** The newest of a progression's games that was, or was not, played at Nightmare: what Play again picks its choices from on a path with Nightmare steps. Null when there is none. */
export function newestGameId<TRun>(user: UserDb<TRun>, id: string, nightmare: boolean): string | null {
  const atNightmare = sql`json_extract(${standaloneGames.loadout}, '$.difficulty') = 'Nightmare'`;
  const row = user
    .select({ id: standaloneGames.id })
    .from(standaloneGames)
    .where(and(isNull(standaloneGames.archivedAt), taggedWith(id), nightmare ? atNightmare : not(atNightmare)))
    .orderBy(desc(standaloneGames.createdAt))
    .get();
  return row?.id ?? null;
}

/** When each open (not archived) playthrough was last written, by save id: the hub compares it with a progression's last deal. */
export function saveWrittenAt<TRun>(user: UserDb<TRun>): Map<string, number> {
  const rows = user.select({ id: saves.id, at: saves.updatedAt }).from(saves).where(isNull(saves.archivedAt)).all();
  return new Map(rows.map((row) => [row.id, row.at ?? 0]));
}

/** The campaigns the player has open (not archived), each once: a progression's outcome says a campaign that holds the quest does not change. */
export function openCampaignIds<TRun>(user: UserDb<TRun>): ReadonlySet<string> {
  return new Set(user.select({ campaignId: saves.campaignId }).from(saves).where(isNull(saves.archivedAt)).all().map((row) => row.campaignId));
}
