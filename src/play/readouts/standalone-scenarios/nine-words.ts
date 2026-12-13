import { plural } from "../../words/list.ts";

/** The note and the spoken words of the Map dial: the most resource tokens any region holds against the 3 that bring a Nazgûl (stage 1). */
export const mapNote = (most: number, regions: readonly string[], stageOne: boolean): string =>
  most === 0
    ? "No region holds a resource token."
    : `${regions.join(" and ")} ${regions.length === 1 ? "holds" : "hold"} ${plural(most, "resource token", "resource tokens")}.${stageOne ? ` The third token on a region is removed and brings a Nazgûl onto it.` : ""}`;

export const mapNearWords = (regions: readonly string[]): string => `One more token on ${regions.join(" or ")} brings a Nazgûl onto it.`;

export const mapLimitWords = "3 tokens on a region bring a Nazgûl";

/** The line of the group: where it is and where it may move. */
export const groupLine = (here: string, reach: readonly string[], next: readonly string[], freeUsed: boolean, easy: boolean, travelling: boolean): string => {
  const cost = freeUsed ? `a move now costs ${easy ? 1 : 3} progress on the main quest` : "the first move of the round is free";
  const where = travelling && reach.length > 0 ? `It may move to ${reach.join(", ")}` : `It lies next to ${next.join(", ")}`;
  return `The group is on ${here}. ${where}; ${cost}.`;
};

export const LEGEND: readonly string[] = [
  "Group is the group's current region; Move is a region it may move to now, in the Travel phase.",
  "●n is the resource tokens on the region; n cards is the cards lying on it, listed below.",
];
