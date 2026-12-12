// A card's side B off the table (user report, issue #414: a quest card's back could not be seen from the Cards tab): whether a card has
// one, its printed lines and its facts as the card screen shows them. A quest stage, a campaign card, a Nightmare setup card, a two-sided
// contract, objective, location or enemy, and an upgradable card's Upgraded side have one.
import type { UpgradedStats } from "../../catalog/schema";
import { contractSides } from "../../play/cards/contract-sides";
import { sideText } from "../../play/cards/ledger";
import { officialKey } from "../images/official/available";
import { hasPictureHere } from "../images/lookup";

export type CardSidesRow = { code: string; typeCode: string | null; text: string | null; backImagesrc: string | null };

/** Whether the card has a side B: a contract printed with two sides, a side B picture to show (bundled or a held Italian file) or download, or side B lines in the printed-text ledger. */
export function hasSideB(card: CardSidesRow): boolean {
  return contractSides(card.typeCode, card.text) != null || card.backImagesrc != null || hasPictureHere(`${card.code}.B`) || officialKey(`${card.code}.B`) || sideText(card.code, "B") != null;
}

/** Side B's printed lines: a contract's own side B, else the ledger's; null when neither holds any (never side A's text). */
export function sideBText(card: CardSidesRow): string | null {
  return contractSides(card.typeCode, card.text)?.B ?? sideText(card.code, "B");
}

/** A card row as its side A: a contract or player objective printed with both sides in one text keeps side A's lines only (contractSides); any other row is its own side A. */
export function sideARow<R extends CardSidesRow>(row: R): R {
  const sides = contractSides(row.typeCode, row.text);
  return sides ? { ...row, text: sides.A } : row;
}

/** The stats a card row carries: side A's, except a quest stage's quest points, which only its side B prints. */
type StatsRow = {
  typeCode: string;
  cost: string | null;
  threat: number | null;
  willpower: number | null;
  attack: number | null;
  defense: number | null;
  health: number | null;
  questPoints: number | null;
  engagementCost: number | null;
};

/**
 * A card row as its side B: side B's title where it prints one, its own lines (sideBText) and no errata. Its stats are the ones the
 * catalog holds for side B (`upgraded`: a ship-objective's Upgraded side, the Stormcaller's Campaign Mode only side), else none, since
 * the row's are side A's, except a quest stage's quest points, which are side B's.
 */
export function sideBRow<R extends CardSidesRow & StatsRow & { name: string; backName: string | null; errata: string | null; upgraded: UpgradedStats | null }>(row: R): R {
  const up = row.upgraded;
  const questPoints = row.typeCode === "quest" ? row.questPoints : null;
  return {
    ...row,
    name: row.backName ?? row.name,
    text: sideBText(row),
    errata: null,
    cost: null,
    threat: up?.threat ?? null,
    willpower: up?.willpower ?? null,
    attack: up?.attack ?? null,
    defense: up?.defense ?? null,
    health: up?.health ?? null,
    questPoints,
    engagementCost: up?.engagementCost ?? null,
  };
}
