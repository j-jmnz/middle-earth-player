// The rows of the deck's card list (docs/design-system.md, Deck builder): the deck as a short list of names, shown beside the pool while
// the player adds cards. Heroes first, then each card type the deck holds, then the side deck when it holds a card. A type with no card
// has no heading here: the list says only what the deck holds.
import { fanMadeShown } from "../data/fan-made";
import type { DraftCard, DraftPile } from "./draft";
import { deckSections, type DeckFace } from "./status";
import type { EditorCard } from "./grid";

/** The deck's or the side deck's cards with what the catalog says of each: the editor's grid and this list both draw them. */
export function editorCardsOf(cards: readonly DraftCard[], faces: ReadonlyMap<string, DeckFace>, pile: DraftPile): EditorCard[] {
  return cards.map((card) => {
    const face = faces.get(card.code);
    return {
      code: card.code,
      count: card.count,
      cost: face?.cost ?? null,
      name: face?.name ?? card.code,
      typeCode: face?.typeCode ?? null,
      imagesrc: face?.imagesrc ?? null,
      deckLimit: face?.deckLimit ?? null,
      sphereCode: face?.sphereCode ?? null,
      sphereName: face?.sphereName ?? null,
      pile,
      fanMade: face?.origin != null && fanMadeShown(),
    };
  });
}

export type CardListHero = { code: string; name: string; threat: number | null; sphereCode: string | null; imagesrc: string | null };

export type CardListRow =
  | { kind: "heading"; key: string; title: string; count: string }
  | { kind: "hero"; key: string; hero: CardListHero }
  | { kind: "card"; key: string; card: EditorCard }
  | { kind: "empty"; key: string; text: string };

/** The list's rows for the deck's heroes, its cards and its side deck. `heroLimit` is the number of hero slots (three, or the contract's). */
export function cardListRows(heroes: readonly CardListHero[], cards: readonly EditorCard[], side: readonly EditorCard[], heroLimit: number): CardListRow[] {
  const rows: CardListRow[] = [{ kind: "heading", key: "heading-hero", title: "Heroes", count: `${heroes.length} of ${heroLimit}` }];
  for (const hero of heroes) rows.push({ kind: "hero", key: `hero-${hero.code}`, hero });
  if (heroes.length === 0) rows.push({ kind: "empty", key: "empty-hero", text: "No heroes yet." });
  const sections = deckSections<EditorCard>(cards).filter((row) => row.kind !== "empty");
  for (const row of sections) {
    if (row.kind === "type" && row.count > 0) rows.push({ kind: "heading", key: row.key, title: row.title, count: String(row.count) });
    else if (row.kind === "card") rows.push({ kind: "card", key: `deck-${row.card.code}`, card: row.card });
  }
  if (cards.length === 0) rows.push({ kind: "empty", key: "empty-cards", text: "No cards yet." });
  if (side.length > 0) {
    const sorted = [...side].sort((left, right) => left.name.localeCompare(right.name) || left.code.localeCompare(right.code));
    rows.push({ kind: "heading", key: "heading-side", title: "Side deck", count: String(sorted.reduce((sum, card) => sum + card.count, 0)) });
    for (const card of sorted) rows.push({ kind: "card", key: `side-${card.code}`, card });
  }
  return rows;
}
