// Rules: alep.saga-rules-the-scouring-of-the-shire, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 500001:B:1, 500005:B:1, 500007:A:2, 500027:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Table). The words of the pieces The Scouring of the Shire's cards hold on the table (scouring.ts beside it). Pure.
import { plural } from "../../words/list.ts";

/** The tokens on Saruman before the last stage: he lies set aside until the first Sharkey reveal, and each token is one progress the last stage may hold. */
export const tokensWords = (tokens: number, inPlay: boolean): string =>
  `Saruman ${inPlay ? "is in play and" : "lies set aside and"} holds ${plural(tokens, "resource token", "resource tokens")}. Many Partings places 2 on him each time it is used, and at the end of each staging step he gets 1 for each player. The last stage can hold no more progress than he has tokens.`;

/** The cap of The Very Last Stroke: the progress on the stage against the tokens on Saruman. */
export const capWords = (progress: number, tokens: number): string => `The Very Last Stroke holds ${progress} of the ${plural(tokens, "token", "tokens")} on Saruman. It cannot take more progress than he has tokens, and it cannot be defeated while he is in play.`;

export const capLimitWords = (tokens: number): string => `${plural(tokens, "token", "tokens")} on Saruman cap the stage's progress`;

export const capNearWords = (): string => "No more progress can be placed on the stage until Saruman gets more tokens.";

/** The pill of a Lockholes that holds a captured ally, spoken with its owner. */
export const lockholesPill = (count: number, owners: readonly string[]): { text: string; loses: boolean; speech: string; count: number } => ({
  text: `${count} captured`,
  loses: false,
  count,
  speech: `${plural(count, "ally", "allies")} captured underneath: ${owners.join(", ")}`,
});

/** The line under a card The Lockholes holds. */
export const lockholesLine = (owners: readonly string[]): string => `${owners.join(", ")} lies facedown under The Lockholes, out of play. It returns to play ready, under its owner's control, when The Lockholes is explored.`;
