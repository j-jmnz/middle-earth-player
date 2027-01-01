// What the Campaigns hub reads for the progressions (docs/design-system.md, Campaigns (campaign list)): for each progression, where it stands, its last game and the heroes to show. Read on focus; plain data, so
// `keepSame` can hold it between reads.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { findProgressionPath } from "../../campaign/progression/paths";
import { isArchived, type Progression } from "../../campaign/progression/row";
import { listWonRuns, progressionGames, type ProgressionGames } from "./data";
import { deckListsStore } from "../deck/deck-lists-store";
import { readDeck } from "../deck/store";
import { fanMadeOn } from "./computed";
import { progressionProgress } from "./progress";
import { standingOf, type Standing } from "./journeys";

export type Journey = {
  progression: Progression;
  /** Where it stands; null when every step is won (the hub does not list it). */
  standing: Standing | null;
  games: ProgressionGames;
  /** The heroes of each seat: the last game's, else the first deck of its list's. */
  heroes: readonly (readonly string[])[];
  /** When it was last dealt (ms): where it sits among the campaign saves. */
  at: number;
};

/** Each progression's journey. A progression whose path the data does not hold is left out. */
export function readJourneys<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, progressions: readonly Progression[]): Journey[] {
  if (progressions.length === 0) return [];
  const wins = listWonRuns(user);
  const fanMade = fanMadeOn();
  return progressions.flatMap((progression) => {
    const path = findProgressionPath(progression.path);
    if (!path) return [];
    const progress = progressionProgress(progression, path, wins, fanMade);
    const games = progressionGames(user, progression.id);
    const first = deckListsStore.getState().lists.find((list) => list.id === progression.deckList)?.decks[0];
    const deck = first ? readDeck(user, first) : null;
    const heroes = games.last?.heroes ?? (deck ? [deck.heroes] : []);
    return [{ progression, standing: standingOf(progress), games, heroes, at: games.at }];
  });
}

/** The journeys the hub and the briefing's note show: those of the progressions that are not archived. */
export function readHubJourneys<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, progressions: readonly Progression[]): Journey[] {
  return readJourneys(user, progressions.filter((item) => !isArchived(item)));
}
