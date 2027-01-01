// What History reads from the stores on focus: the runs, the open and archived playthroughs (each with the line that words it), the
// open and archived standalone games, and where each progression stands.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { Progression } from "../../campaign/progression/row";
import type { RunRecord } from "../../campaign/runs";
import type { ListedStandalone } from "../../campaign/standalone";
import { campaignOf } from "../data/campaign-data";
import { listArchivedSaves, listSaves, type ListedSave } from "../data/campaign-store";
import { listRuns } from "../data/run-store";
import { NO_TOTALS, readTotals, type ProfileTotals } from "../profile/read";
import { readJourneys, type Journey } from "../progression/hub";
import { saveLine, type SaveLine } from "./save-line";
import { listArchivedStandalone, listStandalone } from "../data/standalone-store";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** A playthrough with the line that words it (its name, seats, progress and next step). */
export type LibrarySave = { id: string; save: ListedSave; line: SaveLine };

export type Library = { runs: RunRecord[]; saves: LibrarySave[]; archivedSaves: LibrarySave[]; games: ListedStandalone[]; archivedGames: ListedStandalone[]; journeys: Journey[]; totals: ProfileTotals };

export const EMPTY_LIBRARY: Library = { runs: [], saves: [], archivedSaves: [], games: [], archivedGames: [], journeys: [], totals: NO_TOTALS };

const worded = (save: ListedSave): LibrarySave => ({ id: save.id, save, line: saveLine(save, campaignOf(save.campaignId)?.name ?? save.campaignId) });

/** A progression as History lists it. */
export type LibraryJourney = { id: string; journey: Journey };

/**
 * The journeys as the progressions stand now, those on the hub (the one dealt last first) and the archived ones (the last one put away first). A change of the
 * progressions after the read (Undo in the toast, Rename) shows at once, and one deleted since is left out.
 */
export function libraryJourneys(read: readonly Journey[], progressions: readonly Progression[]): { live: LibraryJourney[]; archived: LibraryJourney[] } {
  const all = read.flatMap((journey): LibraryJourney[] => {
    const progression = progressions.find((item) => item.id === journey.progression.id);
    return progression ? [{ id: progression.id, journey: { ...journey, progression } }] : [];
  });
  const putAwayAt = (item: LibraryJourney) => item.journey.progression.archivedAt ?? 0;
  return {
    live: all.filter((item) => item.journey.progression.archivedAt === undefined).sort((a, b) => b.journey.at - a.journey.at),
    archived: all.filter((item) => item.journey.progression.archivedAt !== undefined).sort((a, b) => putAwayAt(b) - putAwayAt(a)),
  };
}

export function readLibrary<TRun>(user: UserDb<TRun>, progressions: readonly Progression[]): Library {
  return {
    runs: listRuns(user),
    saves: listSaves(user).map(worded),
    archivedSaves: listArchivedSaves(user).map(worded),
    games: listStandalone(user),
    archivedGames: listArchivedStandalone(user),
    journeys: readJourneys(user, progressions),
    totals: readTotals(user),
  };
}
