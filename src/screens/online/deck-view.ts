// The other player's deck as the waiting room's sheet reads it (docs/architecture.md, Online session, The screens): the heroes with their sphere and starting threat, and the deck's cards in name order with their copies. While the card text is Spanish the names shown and their order are Spanish.
// Pure: the world gives each card's name, type and sphere. A table has this only while Open hands is on, since the face carries the cards only then.
import type { Face } from "../../campaign/online/protocol";
import { byShownName, type SpanishNames } from "../../play/cards/spanish/card-names.ts";

/** What the sheet needs of a card: its printed name, type and sphere (null for neutral). */
export type CardWords = { name: string; type: string; sphere: string | null; threat: number | null };

export type DeckRow = { code: string; name: string; shownName?: string; line: string; copies: number };

const word = (text: string): string => (text === "" ? "" : text[0]!.toUpperCase() + text.slice(1));

/** The sphere and the type of a card as one muted line: "Event · Tactics". Heroes lead with the sphere and end with the threat: "Tactics · Threat 11". */
export function cardLine(card: CardWords): string {
  const sphere = card.sphere ? word(card.sphere) : "Neutral";
  if (card.type === "hero") return card.threat === null ? sphere : `${sphere} · Threat ${card.threat}`;
  return `${word(card.type)} · ${sphere}`;
}

// English keeps its order by code units, then code.
const byCodeUnits = (a: DeckRow, b: DeckRow): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.code < b.code ? -1 : 1);

/** The sheet's two lists: the heroes in the order the face gives them, and the deck's cards by name (then code). A code the world does not know shows as its code. */
export function deckRows(face: Face, cardOf: (code: string) => CardWords | undefined, names: SpanishNames | null = null): { heroes: DeckRow[]; deck: DeckRow[]; count: number } {
  const row = (code: string, copies: number): DeckRow => {
    const card = cardOf(code);
    const name = card?.name ?? code;
    return { code, name, ...(names ? { shownName: names.get(code) ?? name } : {}), line: card ? cardLine(card) : "", copies };
  };
  const deck = (face.cards ?? []).map(([code, copies]) => row(code, copies)).sort(names ? byShownName : byCodeUnits);
  return { heroes: face.heroes.map((code) => row(code, 1)), deck, count: deck.reduce((sum, one) => sum + one.copies, 0) };
}
