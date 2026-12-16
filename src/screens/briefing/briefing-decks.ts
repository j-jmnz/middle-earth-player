// The saved decks the briefing's seats pick from (docs/brief.md, Deckbuilding): read in the Decks tab's order, narrowed to the open deck list,
// with the Ring-bearer candidates, the hero faces, readiness and the one filter every seat's list shares.
import { and, eq, like } from "drizzle-orm";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { cards, packs } from "../../catalog/schema";
import { deckListHasFanMade, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, type DeckListFilter } from "../deck/list";
import { decksInList } from "../deck/deck-lists";
import { useDeckLists, useOpenDeckList } from "../deck/deck-lists-store";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckReadiness, type DeckFace, type DeckReadiness } from "../deck/status";
import { deckFaces, listDecks, notAppliedIn, type SavedDeck } from "../deck/store";
import { starterSeedReason, starterSeedStatus, subscribeStarterSeed, type StarterSeed } from "../deck/starter-decks";
import { useDatabases } from "../data/databases";

export type BriefingDecks = {
  savedDecks: SavedDeck[];
  seeded: StarterSeed;
  seedReason: string | null;
  // Fellowship-sphere heroes with the Ring-bearer trait, for the slot. Every saga box prints its own Frodo Baggins, so
  // each is named with the pack it came in.
  candidates: { code: string; name: string; packName: string | null }[];
  faces: ReadonlyMap<string, DeckFace>;
  // Whether each deck is ready to play (rr.deckbuilding): a deck saves before it is, and is not offered until it is.
  readiness: ReadonlyMap<string, DeckReadiness>;
  // The decks of the open deck list (every saved deck while none is open), their ids for the list chips' counts, the one filter over every
  // seat's list, and the decks it keeps of the open list.
  inList: readonly SavedDeck[];
  savedIds: ReadonlySet<string>;
  filter: DeckListFilter;
  setFilter: (next: DeckListFilter) => void;
  spheres: { code: string; name: string }[];
  threats: number[];
  traits: string[];
  shown: SavedDeck[];
  // A saved deck holds a fan-made card: the list's bar then offers Official only and With fan-made.
  fanMade: boolean;
  // The codes whose printed text the app does not apply (src/play/cards/not-applied.ts), and each card's type for its loss words.
  inactive: ReadonlySet<string>;
  typeOf: (code: string) => string | null;
};

/**
 * The saved decks in the Decks tab's order (read again on focus, so a deck finished through Open in Decks comes back
 * ready, and once the starter decks are inserted), the Ring-bearer candidates, the hero faces, readiness and the filter.
 */
// `extraHeroes`: heroes outside every saved deck whose faces the seats show (a campaign's hero swaps, src/campaign/heroes/hero-swaps.ts).
export function useBriefingDecks(saga: boolean, extraHeroes?: readonly string[]): BriefingDecks {
  const { catalog, user } = useDatabases();
  // The starter decks are inserted just after launch; read the list again when that finishes.
  const seeded = useSyncExternalStore(subscribeStarterSeed, starterSeedStatus, () => "pending" as const);
  const seedReason = useSyncExternalStore(subscribeStarterSeed, starterSeedReason, () => null);
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  useFocusEffect(
    useCallback(() => {
      setSavedDecks(seeded === "pending" ? [] : listDecks(user));
    }, [seeded, user]),
  );
  // The Ring-bearer candidates belong to a saga campaign; outside one the briefing has no such slot.
  const candidates = useMemo(
    () =>
      !saga
        ? []
        : catalog
        .select({ code: cards.code, name: cards.name, packName: packs.name })
        .from(cards)
        .leftJoin(packs, eq(packs.code, cards.packCode))
        .where(and(eq(cards.typeCode, "hero"), eq(cards.sphereCode, "fellowship"), like(cards.traits, "%Ring-bearer%")))
        .orderBy(cards.code)
        .all(),
    [catalog, saga],
  );
  // One string, so a new array of the same heroes keeps the faces.
  const extraKey = (extraHeroes ?? []).join(",");
  const faces = useMemo(
    () =>
      deckFaces(catalog, [
        ...candidates.map((card) => card.code),
        ...(extraKey === "" ? [] : extraKey.split(",")),
        ...savedDecks.flatMap((deck) => [...deck.heroes, ...deck.cards.map((card) => card.code), ...deck.side.map((card) => card.code)]),
      ]),
    [catalog, candidates, savedDecks, extraKey],
  );
  const casual = useCasualDecks();
  const readiness = useMemo(() => new Map(savedDecks.map((deck) => [deck.id, deckReadiness(deck, faces, saga, deckMinimum(deck, casual))])), [savedDecks, faces, saga, casual]);
  const [filter, setFilter] = useState<DeckListFilter>(emptyDeckListFilter);
  // The picker opens on the deck list the player had open last (docs/brief.md, Deckbuilding).
  const lists = useDeckLists();
  const openList = useOpenDeckList();
  const inList = useMemo(() => decksInList(savedDecks, { lists, open: openList }, openList), [savedDecks, lists, openList]);
  const savedIds = useMemo(() => new Set(savedDecks.map((deck) => deck.id)), [savedDecks]);
  const spheres = useMemo(() => deckListSpheres(inList, faces), [inList, faces]);
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const threats = useMemo(() => deckListThreats(inList, faces), [inList, faces]);
  const traits = useMemo(() => deckListTraits(inList, faces), [inList, faces]);
  const fanMade = useMemo(() => deckListHasFanMade(inList, faces), [inList, faces]);
  const shown = useMemo(() => filterDecks(inList, filter, faces, (deck) => readiness.get(deck.id)?.ready ?? false, inactive), [inList, filter, faces, readiness, inactive]);
  const typeOf = useCallback((code: string) => faces.get(code)?.typeCode ?? null, [faces]);
  return { savedDecks, seeded, seedReason, candidates, faces, readiness, inList, savedIds, filter, setFilter, spheres, threats, traits, shown, fanMade, inactive, typeOf };
}
