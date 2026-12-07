// Rules: alep.loot-piles, rr.quest-advancement (data/rules/entries.json); ledger lines 300086:B:3, 300048:A:1 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table). The words of the pieces Ambush at Erelas holds on the table (erelas.ts beside it). Pure.
import { possessive } from "../../words/owner.ts";

const cards = (count: number): string => (count === 1 ? "1 card" : `${count} cards`);

/** The pill on an enemy or objective that holds a loot pile: "3 loot", and the sentence a screen reader hears after its name. `loot` lifts it a row above the foot row where the card wears an engagement cost there (`underLifted`, table-piece.ts). */
export function lootPillWords(count: number): { text: string; loses: boolean; speech: string; loot: true } {
  return { text: `${count} loot`, loses: false, speech: `${cards(count)} in its loot pile`, loot: true };
}

/** The label of a pile card in its host's preview: whose pile it lies in and, whose card it is. */
export function lootRoleWords(host: string, owner: string | null): string {
  return owner != null ? `In ${possessive(host)} loot pile · ${owner} card` : `In ${possessive(host)} loot pile`;
}

/** The row of a pile card in a pick: the card first, then the pile it lies in, then whose card it is ("Blade of Gondolin · Player 2's card · in Pillaging Swordsman's loot pile"). */
export function lootRowWords(card: string, host: string, owner: string | null): string {
  return `${card}${owner != null ? ` · ${owner} card` : ""} · in ${possessive(host)} loot pile`;
}

/** What the preview of a host says of its loot pile. */
export const lootPileWords = (count: number): string => `Loot pile: ${cards(count)}, faceup and out of play. ${count === 1 ? "It is" : "They are"} blank but for cost, sphere and type.`;

/** What the preview of a pile card says of its own text. */
export const LOOT_BLANK = "Blank in a loot pile: only its cost, sphere and type count.";

/** The preview line of stage 1B: the resource tokens against the 1 + 2 for each player that advance it. */
export const tokensWords = (tokens: number, limit: number): string =>
  `This stage holds ${tokens} of ${limit} resource tokens. One is placed each time an enemy is destroyed. At ${limit} (1 and 2 for each player) the players advance to the next stage.`;

/** The dial's note: the limit is on the dial itself ("0/3"), so it is said there once. */
export const TOKENS_NOTE = "One is placed each time an enemy is destroyed.";

export const tokensLimitWords = "1 and 2 for each player advance the stage";
