// What changed on this device, read from user.db without a migration (docs/architecture.md, Accounts): the time of the last change to a save, a deck, a run or a setting, and a marker
// that differs whenever any of them changed. The device stores the marker at each sync; a different marker later means "the device changed since the last sync".
//
// The tables record change times unevenly, so the marker is a signature of what each table can show, and the time is the latest of the times there are:
//   saves.updated_at       every deal, intent, resolution and note (archive and restore write archived_at, which the signature counts);
//   standalone_games       created_at only: an open game's progress shows as the byte length of its stored intents and result, and archiving as archived_at;
//   decks.updated_at       a saved deck (a reorder or a star writes position and favourite, which the signature sums);
//   runs                   a run is written once, so its count and latest end time;
//   ticked printed lines   a `feats` row `printed:<id>` with no run is the player's own tick: its count and latest time. A marker made to be stored has the part always; a marker made to be compared with
//                          the stored one (`against`) has it only when the stored one does, so the first sync after the update, which stores the part, is not read as a change on a device that has ticks;
//   settings               no time at all: the signature counts the rows and sums the bytes of their values, without the rows the app keeps about this computer (SKIPPED_SETTINGS).
// So a setting changed alone moves the marker and leaves the time where it was, and two edits that cancel in a sum are missed; both are rare and err toward the app asking, never toward
// replacing. Only aggregates are selected: no save, intent or deck is parsed (.claude/rules/code-standards.md, Saving).
import { and, isNull, like, notInArray, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { PRINTED_PREFIX } from "../../campaign/achievements/judge";
import { decks, feats, runs, saves, settings, standaloneGames } from "../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** The settings rows that describe this computer, not the player's choices: the update check's answer and the place an update returns to, the news it has shown, the web app's install notes and backup time, the picture cache, the order of each open game's hand and the run back-fill. */
export const SKIPPED_SETTINGS: readonly string[] = ["update", "update-return", "news", "web", "pictures", "runs-backfill", "hand-orders"];

export type DeviceChange = {
  /** The time of the last change the tables can show (ms since 1970), or null when there is none. */
  changedAt: number | null;
  /** A string that is equal for equal contents of the signature above. */
  marker: string;
  /** Whether the device holds a campaign save, a standalone game, a deck or a run: what a player made, and what a sync would replace. Settings alone do not count. */
  hasSaves: boolean;
};

const n = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/**
 * The latest change on the device and its marker. A caller that compares the marker with the one stored at the last sync passes that one as `against`: a marker stored before the ticks were read
 * has no `ticks=` part and is compared in that form. A caller that stores the marker passes nothing and gets the whole form.
 */
export function readDeviceChange<TRun>(user: Db<TRun>, against?: string | null): DeviceChange {
  const save = user
    .select({ rows: sql<number>`count(*)`, at: sql<number | null>`max(${saves.updatedAt})`, archived: sql<number | null>`max(${saves.archivedAt})`, archivedRows: sql<number>`count(${saves.archivedAt})` })
    .from(saves)
    .get();
  const standalone = user
    .select({
      rows: sql<number>`count(*)`,
      at: sql<number | null>`max(${standaloneGames.createdAt})`,
      archived: sql<number | null>`max(${standaloneGames.archivedAt})`,
      archivedRows: sql<number>`count(${standaloneGames.archivedAt})`,
      open: sql<number | null>`sum(length(cast(${standaloneGames.activeScenario} as blob)))`,
      ended: sql<number | null>`sum(length(cast(${standaloneGames.result} as blob)))`,
    })
    .from(standaloneGames)
    .get();
  const deck = user
    .select({ rows: sql<number>`count(*)`, at: sql<number | null>`max(${decks.updatedAt})`, starred: sql<number | null>`sum(${decks.favourite})`, placed: sql<number | null>`sum(coalesce(${decks.position}, -1))` })
    .from(decks)
    .get();
  const run = user.select({ rows: sql<number>`count(*)`, at: sql<number | null>`max(coalesce(${runs.endedAt}, ${runs.startedAt}))` }).from(runs).get();
  const tick = user
    .select({ rows: sql<number>`count(*)`, at: sql<number | null>`max(${feats.earnedAt})` })
    .from(feats)
    .where(and(like(feats.id, `${PRINTED_PREFIX}%`), isNull(feats.runId)))
    .get();
  const setting = user
    .select({ rows: sql<number>`count(*)`, bytes: sql<number | null>`sum(length(cast(${settings.value} as blob)))` })
    .from(settings)
    .where(notInArray(settings.key, [...SKIPPED_SETTINGS]))
    .get();

  const againstHasTicks = against === undefined || against === null || against.split(";").some((part) => part.startsWith("ticks="));
  const times = [save?.at, save?.archived, standalone?.at, standalone?.archived, deck?.at, run?.at, tick?.at].map(n).filter((time) => time > 0);
  const marker = [
    ["saves", save?.rows, save?.at, save?.archived, save?.archivedRows],
    ["standalone", standalone?.rows, standalone?.at, standalone?.archived, standalone?.archivedRows, standalone?.open, standalone?.ended],
    ["decks", deck?.rows, deck?.at, deck?.starred, deck?.placed],
    ["runs", run?.rows, run?.at],
    ["settings", setting?.rows, setting?.bytes],
    ...(againstHasTicks ? [["ticks", tick?.rows, tick?.at]] : []),
  ]
    .map(([name, ...values]) => `${String(name)}=${values.map((value) => n(value)).join(",")}`)
    .join(";");
  return { changedAt: times.length > 0 ? Math.max(...times) : null, marker, hasSaves: n(save?.rows) + n(standalone?.rows) + n(deck?.rows) + n(run?.rows) > 0 };
}
