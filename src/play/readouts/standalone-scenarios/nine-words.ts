import type { ScenarioState } from "../../../rules/core/state.ts";
import { neighborOf } from "../../../rules/families/alep-standalone/regions/map.ts";
import { freeMoveUsed } from "../../../rules/families/alep-standalone/regions/round.ts";
import { plural } from "../../words/list.ts";

/** The note and the spoken words of the Map dial: the most resource tokens any region holds against the 3 that bring a Nazgûl (stage 1). */
export const mapNote = (most: number, regions: readonly string[], stageOne: boolean): string =>
  most === 0
    ? "No region holds a resource token."
    : `${regions.join(" and ")} ${regions.length === 1 ? "holds" : "hold"} ${plural(most, "resource token", "resource tokens")}.${stageOne ? ` The third token on a region is removed and brings a Nazgûl onto it.` : ""}`;

export const mapNearWords = (regions: readonly string[]): string => `One more token on ${regions.join(" or ")} brings a Nazgûl onto it.`;

export const mapLimitWords = "3 tokens on a region bring a Nazgûl";

/** The line at the panel's foot on stage 1: the limit, in a sentence. */
export const mapFoot = "A region that gets a third resource token loses all three, and a Nazgûl enemy is placed on it.";

/** The line of the group: where it is and where it may move. */
export const groupLine = (here: string, reach: readonly string[], next: readonly string[], freeUsed: boolean, easy: boolean, travelling: boolean): string => {
  const cost = freeUsed ? `a move now costs ${easy ? 1 : 3} progress on the main quest` : "the first move of the round is free";
  const where = travelling && reach.length > 0 ? `It may move to ${reach.join(", ")}` : `It lies next to ${next.join(", ")}`;
  return `The group is on ${here}. ${where}; ${cost}.`;
};

export const LEGEND: readonly string[] = [
  "Group is the group's current region; Move is a region it may move to now, in the Travel phase; Near is a region one token short of a Nazgûl.",
  "The disc is the resource tokens on the region; the card outline is the cards lying on it, listed below.",
];

/** The note over the Travel sheet while the map is laid: what the move costs and that the group may move again; null with no map. */
export function regionMoveNote(game: ScenarioState): string | null {
  const regions = game.regions;
  if (!regions) return null;
  const cost = freeMoveUsed(game) ? `This move removes ${regions.easy ? "1 progress token" : "3 progress tokens"} from the main quest.` : "The first move of each round is free; each later one removes progress from the main quest.";
  return `The group's mark moves to the region north, east, south or west of its current region. ${cost} You may move again.`;
}

/** What a move costs, in a few words for the Travel readout: free once a round, then progress off the main quest. */
export function regionMoveCost(game: ScenarioState): string {
  const regions = game.regions;
  return freeMoveUsed(game) ? `Removes ${regions?.easy ? "1 progress" : "3 progress"} from the main quest` : "This move is free";
}

/** The second line of a region's row on the Travel sheet: the side of the current region it lies on, its tokens and the cards on it, and what the move costs once the free one is used. */
export function regionRowDetail(game: ScenarioState, id: string, nameOf: (id: string) => string): string {
  const regions = game.regions;
  const here = regions?.current;
  const side = regions && here ? (["north", "east", "south", "west"] as const).find((direction) => neighborOf(regions, here, direction) === id) : undefined;
  const tokens = game.cards[id]?.resources ?? 0;
  const on = Object.entries(regions?.at ?? {}).filter(([, at]) => at === id).map(([card]) => nameOf(card));
  return [side && here ? `${side[0]?.toUpperCase()}${side.slice(1)} of ${nameOf(here)}` : null, tokens > 0 ? plural(tokens, "token", "tokens") : null, on.length > 0 ? on.join(", ") : null, freeMoveUsed(game) ? regionMoveCost(game) : null].filter((part) => part != null).join(" · ");
}
