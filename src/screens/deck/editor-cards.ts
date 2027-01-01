// The deck editor's cards with what the catalog says of each, and what the editor asks of them: which + and move marks are refused,
// and the side deck in its order. The grid (grid.tsx) and the deck's card list (card-list.tsx) both read them.
import { sideRefusedType } from "../../catalog/deck-save";
import { byShownName, type SpanishNames } from "../../play/cards/spanish/card-names";
import { fanMadeShown } from "../data/fan-made";
import { draftAddRefused, draftMoveRefused, targetPicks, type DraftAdd, type DraftCard, type DraftPicks, type DraftPile, type TitleLookup } from "./draft";
import { cardCopies, type DeckFace } from "./status";

export type EditorCard = {
  code: string;
  count: number;
  cost: string | null;
  name: string;
  // The name the rows draw and sort by while the card text is Spanish; `name` stays the English one the draft compares.
  shownName?: string;
  typeCode: string | null;
  imagesrc: string | null;
  deckLimit: number | null;
  sphereCode: string | null;
  sphereName: string | null;
  // The pile the card is in: the deck, or its side deck. Its stepper changes that pile.
  pile: DraftPile;
  // A card of a fan-made set, where the app offers fan-made content: its cell wears the Fan-made mark.
  fanMade?: boolean;
};

/** The deck's or the side deck's cards with what the catalog says of each. */
export function editorCardsOf(cards: readonly DraftCard[], faces: ReadonlyMap<string, DeckFace>, pile: DraftPile, names: SpanishNames | null = null): EditorCard[] {
  return cards.map((card) => {
    const face = faces.get(card.code);
    return {
      code: card.code,
      count: card.count,
      cost: face?.cost ?? null,
      name: face?.name ?? card.code,
      ...(names ? { shownName: names.get(card.code) ?? face?.name ?? card.code } : {}),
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

/** The side deck's cards by the name shown (then code), and its number of copies. */
export function sortedSide<TCard extends { code: string; name: string; shownName?: string; count: number }>(cards: readonly TCard[]): { sorted: TCard[]; count: number } {
  const sorted = [...cards].sort(byShownName);
  return { sorted, count: cardCopies(sorted) };
}

/** What the draft's functions take of an editor card. */
export function draftAddOf(card: EditorCard): DraftAdd {
  return { code: card.code, name: card.name, typeCode: card.typeCode ?? "", deckLimit: card.deckLimit };
}

/**
 * The cards among `deckCards` whose + would be refused: the title (any printing) is at its copy limit in the card's pile. Worked out
 * once per change of the deck, keyed `pile:code`.
 */
export function refusedCodes(picks: DraftPicks, deckCards: readonly EditorCard[], lookup: TitleLookup): ReadonlySet<string> {
  const out = new Set<string>();
  for (const card of deckCards) {
    const held = targetPicks(picks, card.pile);
    if (draftAddRefused(held, draftAddOf(card), lookup, card.pile)) out.add(refusedKey(card));
  }
  return out;
}

/** A card's key in refusedCodes: its pile and code, so a card in both piles is asked about in each. */
export function refusedKey(card: Pick<EditorCard, "pile" | "code">): string {
  return `${card.pile}:${card.code}`;
}

/**
 * The cards among `deckCards` whose move mark would be refused: the other pile holds the title's copy limit. Keyed like refusedCodes.
 * A hero or a contract has no mark (`hasMoveMark`), so it is not asked.
 */
export function moveRefusedCodes(picks: DraftPicks, deckCards: readonly EditorCard[], lookup: TitleLookup): ReadonlySet<string> {
  const out = new Set<string>();
  for (const card of deckCards) {
    if (!hasMoveMark(card)) continue;
    if (draftMoveRefused(picks, draftAddOf(card), card.pile, lookup)) out.add(refusedKey(card));
  }
  return out;
}

/** Whether a card has a move mark: a side deck holds no hero, contract or player objective, so those in the deck have none. */
export function hasMoveMark(card: Pick<EditorCard, "pile" | "typeCode">): boolean {
  return card.pile === "side" || !sideRefusedType(card.typeCode);
}
