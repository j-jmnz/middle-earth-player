// user.db `settings`, key "news": the newest version and announcement the News screen has shown, which decide the marks on the hubs' menu button and the
// sidebar (docs/design-system.md, News). Read once when the databases open and written when the News screen shows. It never leaves the device but in a backup or the online save.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { readRow, writeRow } from "../data/settings-row.ts";
import { saves, standaloneGames } from "../data/user-schema.ts";
import { ANNOUNCEMENTS } from "./announcements.ts";
import { allSeen, newsLine, parseSeen, type SeenNews } from "./news.ts";
import { RELEASES } from "./releases.ts";
import { useWords } from "../../ui/words/index.ts";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const NEWS_KEY = "news";
const ALL_SEEN = allSeen(RELEASES, ANNOUNCEMENTS);

// All seen until the row is read, so no mark flashes at launch.
export const newsStore = createStore<{ seen: SeenNews }>()(() => ({ seen: ALL_SEEN }));

// A player with a game in progress or behind them was here before this version, so its news is news to them. A new player has nothing to catch up on.
function hasPlayed<TRun>(user: Db<TRun>): boolean {
  return user.select({ id: saves.id }).from(saves).limit(1).get() !== undefined || user.select({ id: standaloneGames.id }).from(standaloneGames).limit(1).get() !== undefined;
}

function firstSeen<TRun>(user: Db<TRun>): SeenNews {
  if (hasPlayed(user)) return { version: null, announcement: null };
  writeRow(user, NEWS_KEY, ALL_SEEN);
  return ALL_SEEN;
}

/** Loads the row into the store and writes every later change back. Returns the unsubscribe. */
export function bindNews<TRun>(user: Db<TRun>, warn: (message: string) => void): () => void {
  const attempt = (what: string, run: () => void) => {
    try {
      run();
    } catch (error: unknown) {
      warn(`${what} (${error instanceof Error ? error.message : "unknown error"})`);
    }
  };
  attempt("The news mark did not load", () => newsStore.setState({ seen: readRow(user, NEWS_KEY, parseSeen) ?? firstSeen(user) }));
  return newsStore.subscribe(({ seen }, previous) => {
    if (seen !== previous.seen) attempt("The news mark was not saved", () => writeRow(user, NEWS_KEY, seen));
  });
}

/** The News screen has shown: nothing this build carries is new any more. */
export function markNewsSeen(): void {
  if (newsStore.getState().seen !== ALL_SEEN) newsStore.setState({ seen: ALL_SEEN });
}

/** The line that says what is new ("New in 1.28.0"), or null: a string, so a screen draws again only when it changes. */
export function useNewsLine(): string | null {
  const w = useWords();
  return useStore(newsStore, (state) => newsLine(RELEASES, ANNOUNCEMENTS, state.seen, w));
}
