// The open draft's cards with what the catalog says of each, for the deck editor and the deck's card list beside the pool. Both are
// on screen at once in an expanded window, so the catalog's faces for the draft are read once per change of its codes and kept for
// the other (`draftFaces`).
import { useCallback, useMemo } from "react";

import { useSpanishNames } from "../../play/cards/spanish/card-names";
import { useDatabases } from "../data/databases";
import { useDeckDraft, type TitleLookup } from "./draft";
import { editorCardsOf, moveRefusedCodes, refusedCodes } from "./editor-cards";
import type { DeckFace } from "./status";
import { deckFaces } from "./store";

type Catalog = ReturnType<typeof useDatabases>["catalog"];

// The last faces read for each catalog, by the draft's codes joined with NUL: one entry, as only one draft is open.
const lastFaces = new WeakMap<object, { key: string; faces: Map<string, DeckFace> }>();

/** The catalog's faces for the draft's codes (`codeKey`, the codes joined with NUL), read again only when the codes change. */
export function draftFaces(catalog: Catalog, codeKey: string): Map<string, DeckFace> {
  const last = lastFaces.get(catalog);
  if (last?.key === codeKey) return last.faces;
  const faces = deckFaces(catalog, codeKey.length === 0 ? [] : codeKey.split("\0"));
  lastFaces.set(catalog, { key: codeKey, faces });
  return faces;
}

/** The draft's heroes and cards, their faces and title lookup, the editor's cards of each pile, and which + and move marks are refused. */
export function useDraftCards() {
  const heroes = useDeckDraft((current) => current.heroes);
  const cards = useDeckDraft((current) => current.cards);
  const side = useDeckDraft((current) => current.side);
  const { catalog } = useDatabases();
  const codeKey = [...heroes, ...cards.map((card) => card.code), ...side.map((card) => card.code)].join("\0");
  const faces = useMemo(() => draftFaces(catalog, codeKey), [catalog, codeKey]);
  const lookup = useCallback<TitleLookup>((code) => faces.get(code), [faces]);
  // Rebuilt only when the cards or the faces change (not for each key of the deck's name).
  const names = useSpanishNames();
  const editorCards = useMemo(() => editorCardsOf(cards, faces, "deck", names), [cards, faces, names]);
  const sideCards = useMemo(() => editorCardsOf(side, faces, "side", names), [side, faces, names]);
  // Once per change of the heroes or the cards, so the cells are not asked one by one on each render.
  const { refused, moveRefused } = useMemo(() => {
    const held = { heroes, cards, side };
    const all = [...editorCards, ...sideCards];
    return { refused: refusedCodes(held, all, lookup), moveRefused: moveRefusedCodes(held, all, lookup) };
  }, [heroes, cards, side, editorCards, sideCards, lookup]);
  return { heroes, cards, side, codeKey, faces, lookup, editorCards, sideCards, refused, moveRefused };
}
