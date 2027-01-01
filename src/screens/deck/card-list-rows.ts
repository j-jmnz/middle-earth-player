// The rows of the deck's card list (docs/design-system.md, Deck builder): the deck as a short list of names, shown beside the pool while
// the player adds cards. Heroes first, then each card type the deck holds, then the side deck when it holds a card. A type with no card
// has no heading here: the list says only what the deck holds.
import { sortedSide, type EditorCard } from "./editor-cards";
import { deckSections } from "./status";
import { wordsNow, type Words } from "../../ui/words";

export type CardListHero = { code: string; name: string; shownName?: string; threat: number | null; sphereCode: string | null; imagesrc: string | null };

export type CardListRow =
  | { kind: "heading"; key: string; title: string; count: string }
  | { kind: "hero"; key: string; hero: CardListHero }
  | { kind: "card"; key: string; card: EditorCard }
  | { kind: "empty"; key: string; text: string }
  | { kind: "note"; key: string; text: string };

/**
 * The list's rows for the deck's heroes, its cards and its side deck. `heroLimit` is the number of hero slots (three, or the contract's).
 * `sideNote` is what a contract takes from the side deck: it heads the side deck even while that is empty.
 */
export function cardListRows(heroes: readonly CardListHero[], cards: readonly EditorCard[], side: readonly EditorCard[], heroLimit: number, w: Words = wordsNow(), sideNote: string | null = null): CardListRow[] {
  const rows: CardListRow[] = [{ kind: "heading", key: "heading-hero", title: w.dkHeroesHead, count: w.dkOfLimit({ count: heroes.length, most: heroLimit }) }];
  for (const hero of heroes) rows.push({ kind: "hero", key: `hero-${hero.code}`, hero });
  if (heroes.length === 0) rows.push({ kind: "empty", key: "empty-hero", text: w.dkNoneYet({ noun: w.dkNounHeroes }) });
  const sections = deckSections<EditorCard>(cards, w).filter((row) => row.kind !== "empty");
  for (const row of sections) {
    if (row.kind === "type" && row.count > 0) rows.push({ kind: "heading", key: row.key, title: row.title, count: String(row.count) });
    else if (row.kind === "card") rows.push({ kind: "card", key: `deck-${row.card.code}`, card: row.card });
  }
  if (cards.length === 0) rows.push({ kind: "empty", key: "empty-cards", text: w.dkNoCardsYet });
  if (side.length > 0 || sideNote) {
    const { sorted, count } = sortedSide(side);
    rows.push({ kind: "heading", key: "heading-side", title: w.dkSideDeck, count: String(count) });
    if (sideNote) rows.push({ kind: "note", key: "note-side", text: sideNote });
    for (const card of sorted) rows.push({ kind: "card", key: `side-${card.code}`, card });
  }
  return rows;
}
