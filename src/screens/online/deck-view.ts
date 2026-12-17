// The other player's deck as the waiting room's sheet reads it (docs/architecture.md, Online session, The screens): the heroes with their sphere and starting threat, and the deck's cards in name order with their copies.
// Pure: the world gives each card's name, type and sphere. A table has this only while Open hands is on, since the face carries the cards only then.
import type { Face } from "../../campaign/online/protocol";

/** What the sheet needs of a card: its printed name, type and sphere (null for neutral). */
export type CardWords = { name: string; type: string; sphere: string | null; threat: number | null };

export type DeckRow = { code: string; name: string; line: string; copies: number };

const word = (text: string): string => (text === "" ? "" : text[0]!.toUpperCase() + text.slice(1));

/** The sphere and the type of a card as one muted line: "Event · Tactics". Heroes lead with the sphere and end with the threat: "Tactics · Threat 11". */
export function cardLine(card: CardWords): string {
  const sphere = card.sphere ? word(card.sphere) : "Neutral";
  if (card.type === "hero") return card.threat === null ? sphere : `${sphere} · Threat ${card.threat}`;
  return `${word(card.type)} · ${sphere}`;
}

/** The sheet's two lists: the heroes in the order the face gives them, and the deck's cards by name (then code). A code the world does not know shows as its code. */
export function deckRows(face: Face, cardOf: (code: string) => CardWords | undefined): { heroes: DeckRow[]; deck: DeckRow[]; count: number } {
  const row = (code: string, copies: number): DeckRow => {
    const card = cardOf(code);
    return { code, name: card?.name ?? code, line: card ? cardLine(card) : "", copies };
  };
  const deck = (face.cards ?? []).map(([code, copies]) => row(code, copies)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.code < b.code ? -1 : 1));
  return { heroes: face.heroes.map((code) => row(code, 1)), deck, count: deck.reduce((sum, one) => sum + one.copies, 0) };
}
