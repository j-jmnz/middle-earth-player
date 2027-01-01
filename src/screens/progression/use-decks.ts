// The decks of a progression for its Decks block (docs/design-system.md, Progression): the decks of its list as the Decks tab orders them, each with how it stands against the pool of the step
// the progression has reached, the Core Set decks the list does not hold yet, and the hero faces of both. Read again each time the screen is shown, so a deck edited in the editor comes back current.
import { useShownName } from "../../play/cards/spanish/card-names";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { choicesOf, deckInPool, poolOf as packsUpTo } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { useDeckLists } from "../deck/deck-lists-store";
import { decksInList } from "../deck/deck-lists";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckCountLine, deckReadiness, deckSizeLine, type DeckFace, type DeckReadiness } from "../deck/status";
import { deckFaces, listDecks, type SavedDeck } from "../deck/store";
import { poolOf } from "../pool/cache";
import { addCoreDeck, coreDeckOffers, coreDecks } from "./core-decks";
import { useFanMadeOn } from "./computed";

export type ProgressionDeck = { deck: SavedDeck; detail: string; short: string | null; status: DeckReadiness };

export type ProgressionDecks = {
  decks: readonly ProgressionDeck[];
  offers: readonly PrebuiltDeck[];
  faces: ReadonlyMap<string, DeckFace>;
  /** The names of every saved deck, for a new deck's name. */
  names: readonly string[];
  /** Copies a Core Set deck into the progression's list. */
  add: (deck: PrebuiltDeck) => void;
};

/** `poolStep` is the step the progression's cards go up to (`ProgressionProgress.poolStep`). */
export function useProgressionDecks(progression: Progression, path: ProgressionPath, poolStep: string): ProgressionDecks {
  const w = useWords();
  const shownName = useShownName();
  const { catalog, user } = useDatabases();
  const lists = useDeckLists();
  const casual = useCasualDecks();
  const fanMade = useFanMadeOn();
  const [saved, setSaved] = useState<SavedDeck[]>([]);
  useFocusEffect(
    useCallback(() => {
      setSaved(listDecks(user));
    }, [user]),
  );
  const listId = progression.deckList;
  const listed = useMemo(() => (lists.some((list) => list.id === listId) ? decksInList(saved, lists, listId) : []), [saved, lists, listId]);
  const faces = useMemo(() => deckFaces(catalog, [...coreDecks().flatMap((deck) => deck.heroes), ...listed.flatMap((deck) => [...deck.heroes, ...deck.cards.map((card) => card.code), ...deck.side.map((card) => card.code)])]), [catalog, listed]);
  const { sagas, cards, start } = progression;
  const decks = useMemo(() => {
    // Every step won: the judge names no pool step, and no card is a later one.
    const pool = poolStep === "" ? null : new Set(packsUpTo(path, poolStep, choicesOf({ sagas, cards, start }, fanMade)));
    const rows = poolOf(catalog).everyByCode;
    const packsOf = (code: string) => {
      const row = rows.get(code);
      return row ? (row.packCodes.length > 0 ? row.packCodes : [row.packCode]) : undefined;
    };
    return listed.map((deck) => {
      const minimum = deckMinimum(deck, casual);
      const later = pool === null ? 0 : deckInPool(deck.heroes, deck.cards.map((card) => card.code), pool, packsOf).length;
      const status = later > 0 ? { ready: false, text: w.progDeckRefused({ count: later }) } : deckReadiness(deck, faces, false, minimum, w, shownName);
      return { deck, detail: deckCountLine(deck, faces, minimum, w), short: deckSizeLine(deck, faces, minimum, w), status };
    });
  }, [listed, path, poolStep, sagas, cards, start, fanMade, catalog, casual, faces, w, shownName]);
  const offers = useMemo(() => coreDeckOffers(listed), [listed]);
  const names = useMemo(() => saved.map((deck) => deck.name), [saved]);
  const add = useCallback(
    (deck: PrebuiltDeck) => {
      addCoreDeck(user, deck, listId);
      setSaved(listDecks(user));
    },
    [user, listId],
  );
  return { decks, offers, faces, names, add };
}
