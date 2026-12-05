// A card's side B off the table (user report, issue #414: a quest card's back could not be seen from the Cards tab): whether a card has
// one, and its printed lines. A quest stage, a campaign card, a Nightmare setup card and a two-sided contract or objective have one.
import { contractSides } from "../../play/cards/contract-sides";
import { sideText } from "../../play/cards/ledger";
import { scanAssets } from "../images/scan-map";

export type CardSidesRow = { code: string; typeCode: string | null; text: string | null; backImagesrc: string | null };

/** Whether the card has a side B: a contract printed with two sides, a side B picture to show or download, or side B lines in the printed-text ledger. */
export function hasSideB(card: CardSidesRow): boolean {
  return contractSides(card.typeCode, card.text) != null || card.backImagesrc != null || scanAssets[`${card.code}.B`] != null || sideText(card.code, "B") != null;
}

/** Side B's printed lines: a contract's own side B, else the ledger's; null when neither holds any (never side A's text). */
export function sideBText(card: CardSidesRow): string | null {
  return contractSides(card.typeCode, card.text)?.B ?? sideText(card.code, "B");
}
