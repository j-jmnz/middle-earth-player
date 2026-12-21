// Where a game's card in History leads (gameDestination): its table, its outcome, or the briefing that plays it again.
import type { Href } from "expo-router";

import type { ListedStandalone } from "../../campaign/standalone";
import type { GameDestination } from "./entries";

/** The route of a game's card. Play again keeps the progression's tag only while the progression exists (`holds`); a deleted one leaves an ordinary standalone game. */
export function gameLink(game: ListedStandalone, to: GameDestination["to"], holds: (progressionId: string) => boolean): Href {
  if (to === "table") return { pathname: "/standalone/table/[gameId]", params: { gameId: game.id } };
  if (to === "outcome") return { pathname: "/standalone/outcome/[gameId]", params: { gameId: game.id } };
  const tag = game.loadout?.progression;
  return { pathname: "/standalone/briefing/[scenarioId]", params: tag && holds(tag.id) ? { scenarioId: game.scenarioId, from: game.id, progression: tag.id } : { scenarioId: game.scenarioId, from: game.id } };
}
