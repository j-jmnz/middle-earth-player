// Rules: alep.loot-piles, rr.quest-advancement (data/rules/entries.json); ledger lines 300086:B:3, 300048:A:1 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table). The words of the pieces Ambush at Erelas holds on the table (erelas.ts beside it). Pure.

const cards = (count: number): string => (count === 1 ? "1 card" : `${count} cards`);

/** The pill on an enemy or objective that holds a loot pile: "3 loot", and the sentence a screen reader hears after its name. */
export function lootPillWords(count: number): { text: string; loses: boolean; speech: string } {
  return { text: `${count} loot`, loses: false, speech: `${cards(count)} in its loot pile` };
}

/** The label of a pile card in its host's preview: whose it is (two-handed) and whose pile it lies in. */
export function lootRoleWords(host: string, owner: string | null): string {
  return owner != null ? `In ${host}'s loot pile · ${owner} card` : `In ${host}'s loot pile`;
}

/** The note of the 1B dial: the tokens against the 1 + 2 for each player that advance the stage. */
export const tokensWords = (tokens: number, limit: number): string =>
  `This stage holds ${tokens} of ${limit} resource tokens. One is placed each time an enemy is destroyed. At ${limit} (1 and 2 for each player) the players advance to the next stage.`;

export const tokensLimitWords = (limit: number): string => `${limit} resource tokens, 1 and 2 for each player, advance the stage`;
