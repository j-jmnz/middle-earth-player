// The parameters of the briefing a progression opens (docs/design-system.md, Progression): the quest, the progression, and the seats, decks and difficulty already chosen, so the briefing never opens empty.
// The choices come from the progression's last game (`from`, as Play again does), else the first deck of its list (`deck`).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { findProgressionPath } from "../../campaign/progression/paths";
import type { Progression } from "../../campaign/progression/row";
import { newestGameId, progressionGames } from "./data";
import { deckListsStore } from "../deck/deck-lists-store";

/** `nightmare`: the quest of a Nightmare step, which the briefing deals at Nightmare alone. */
export type PlayParams = { scenarioId: string; progression: string; from?: string; deck?: string; nightmare?: "1" };

/** `from` names a game to pick the choices of (a finished game's outcome passes its own); without it the progression's newest game is the one. `again` (Play again of a quest already won), on a
 * path with Nightmare steps: the newest game at Nightmare for a Nightmare step's quest, else the newest that was not, so an ordinary quest does not open at Nightmare after a Nightmare game. */
export function playParams<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, progression: Progression, scenarioId: string, { from, nightmare, again }: { from?: string; nightmare?: boolean; again?: boolean } = {}): PlayParams {
  const byDifficulty = again === true && findProgressionPath(progression.path)?.steps.some((step) => step.nightmare === true) === true;
  const last = from ?? (byDifficulty ? newestGameId(user, progression.id, nightmare === true) : progressionGames(user, progression.id).newest);
  const first = deckListsStore.getState().lists.find((list) => list.id === progression.deckList)?.decks[0];
  return { scenarioId, progression: progression.id, ...(last ? { from: last } : {}), ...(first ? { deck: first } : {}), ...(nightmare ? { nightmare: "1" as const } : {}) };
}
