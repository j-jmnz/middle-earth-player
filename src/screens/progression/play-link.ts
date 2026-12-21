// The parameters of the briefing a progression opens (docs/design-system.md, Progression): the quest, the progression, and the seats, decks and difficulty already chosen, so the briefing never opens empty.
// The choices come from the progression's last game (`from`, as Play again does), else the first deck of its list (`deck`).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { Progression } from "../../campaign/progression/row";
import { progressionGames } from "../data/progression-data";
import { deckListsStore } from "../deck/deck-lists-store";

export type PlayParams = { scenarioId: string; progression: string; from?: string; deck?: string };

/** `from` names a game to pick the choices of (a finished game's outcome passes its own); without it the progression's newest game is the one. */
export function playParams<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, progression: Progression, scenarioId: string, from?: string): PlayParams {
  const last = from ?? progressionGames(user, progression.id).newest;
  const first = deckListsStore.getState().lists.find((list) => list.id === progression.deckList)?.decks[0];
  return { scenarioId, progression: progression.id, ...(last ? { from: last } : {}), ...(first ? { deck: first } : {}) };
}
