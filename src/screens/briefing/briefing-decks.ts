// The saved decks the briefing's seats pick from (docs/brief.md, Deckbuilding): read in the Decks tab's order, narrowed to the open deck list,
// with the Ring-bearer candidates, the hero faces, readiness and the one filter every seat's list shares.
import { useShownName, useSpanishNames, type SpanishNames } from "../../play/cards/spanish/card-names";
import { and, eq, like } from "drizzle-orm";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { cards, packs } from "../../catalog/schema";
import { deckListHasFanMade, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, type DeckListFilter } from "../deck/list";
import { useOpenListDecks } from "../deck/deck-lists-store";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckReadiness, type DeckFace, type DeckReadiness } from "../deck/status";
import { deckFaces, listDecks, notAppliedIn, type SavedDeck } from "../deck/store";
import { starterSeedReason, starterSeedStatus, subscribeStarterSeed, type StarterSeed } from "../deck/starter-decks";
import { useDatabases } from "../data/databases";
import type { PoolReach } from "../../campaign/progression/pool";
import { addCoreDeck, coreDeckOffers, coreDecks } from "../progression/core-decks";
import { reachWord } from "../progression/step-words";
import { useWords } from "../../ui/words";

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
  // The open list's id, or null: an empty list then says so, not "No decks match".
  openList: string | null;
  savedIds: ReadonlySet<string>;
  filter: DeckListFilter;
  setFilter: (next: DeckListFilter) => void;
  spheres: { code: string; name: string }[];
  threats: number[];
  traits: string[];
  shown: SavedDeck[];
  // The Spanish card names while the card text is Spanish, for the list's search.
  names: SpanishNames | null;
  // A saved deck holds a fan-made card: the list's bar then offers Official only and With fan-made.
  fanMade: boolean;
  // The codes whose printed text the app does not apply (src/play/cards/not-applied.ts), and each card's type for its loss words.
  inactive: ReadonlySet<string>;
  typeOf: (code: string) => string | null;
  // Set while the briefing is a progression's (docs/design-system.md, Briefing): the one list the picker shows, the line that says up to which step its cards go, and for each deck the count of its
  // cards outside the pool (a deck with some is not ready: its row says so and offers Edit deck). Null on every other briefing.
  // `offers` are the Core Set decks the list does not hold yet, and `add` copies one into the list and returns the copy's id (src/screens/progression/core-decks.ts).
  progression: { id: string; list: string; note: string; later: ReadonlyMap<string, number>; offers: readonly PrebuiltDeck[]; add: (deck: PrebuiltDeck) => string } | null;
};

const NONE_LATER: ReadonlyMap<string, number> = new Map();

/** The deck list a progression's briefing is held to: the progression's id, the list's id and how far its cards go. */
export type BriefingProgression = { id: string; list: string; through: PoolReach };

/**
 * The saved decks in the Decks tab's order (read again on focus, so a deck finished through Open in Decks comes back
 * ready, and once the starter decks are inserted), the Ring-bearer candidates, the hero faces, readiness and the filter.
 */
// `extraHeroes`: heroes outside every saved deck whose faces the seats show (a campaign's hero swaps, src/campaign/heroes/hero-swaps.ts).
export function useBriefingDecks(saga: boolean, extraHeroes?: readonly string[], held?: BriefingProgression): BriefingDecks {
  const w = useWords();
  const shownName = useShownName();
  const names = useSpanishNames();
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
  // A progression's picker also shows the heroes of the Core Set decks it offers.
  const extraKey = [...(extraHeroes ?? []), ...(held ? coreDecks().flatMap((deck) => deck.heroes) : [])].join(",");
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
  const readiness = useMemo(() => new Map(savedDecks.map((deck) => [deck.id, deckReadiness(deck, faces, saga, deckMinimum(deck, casual), w, shownName)] as const)), [savedDecks, faces, saga, casual, w, shownName]);
  const [filter, setFilter] = useState<DeckListFilter>(emptyDeckListFilter);
  // The picker opens on the deck list the player had open last (docs/brief.md, Deckbuilding).
  const { listed: inList, savedIds, open: openList } = useOpenListDecks(savedDecks, held?.list ?? null);
  const spheres = useMemo(() => deckListSpheres(inList, faces), [inList, faces]);
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const threats = useMemo(() => deckListThreats(inList, faces), [inList, faces]);
  const traits = useMemo(() => deckListTraits(inList, faces), [inList, faces]);
  const fanMade = useMemo(() => deckListHasFanMade(inList, faces), [inList, faces]);
  const shown = useMemo(() => filterDecks(inList, filter, faces, (deck) => readiness.get(deck.id)?.ready ?? false, inactive, names), [inList, filter, faces, readiness, inactive, names]);
  const typeOf = useCallback((code: string) => faces.get(code)?.typeCode ?? null, [faces]);
  // The decks the gate refuses are known once the scenario's world is (the briefing route, `withLaterCards`); until then none is.
  const heldId = held?.id;
  const heldList = held?.list;
  const offers = useMemo(() => (heldList === undefined ? [] : coreDeckOffers(inList)), [heldList, inList]);
  const add = useCallback(
    (deck: PrebuiltDeck) => {
      const id = addCoreDeck(user, deck, heldList ?? "");
      setSavedDecks(listDecks(user));
      return id;
    },
    [user, heldList],
  );
  const progression = held && heldId !== undefined && heldList !== undefined ? { id: heldId, list: heldList, note: w.progOnlyUpTo({ step: reachWord(held.through, w) }), later: NONE_LATER, offers, add } : null;
  return { savedDecks, seeded, seedReason, candidates, faces, readiness, inList, openList, savedIds, filter, setFilter, spheres, threats, traits, shown, fanMade, inactive, typeOf, progression, names };
}

/**
 * The decks with the ones the deal's gate refuses marked: each has its count of cards outside the pool (`laterCards`), is not ready, and says so in its row. `words` says the row's reason. A deck list the gate leaves alone is returned as it is.
 */
export function withLaterCards(decks: BriefingDecks, later: ReadonlyMap<string, number>, words: (count: number) => string): BriefingDecks {
  if (!decks.progression || later.size === 0) return decks;
  const readiness = new Map(decks.readiness);
  for (const [id, count] of later) readiness.set(id, { ready: false, text: words(count) });
  const shown = filterDecks(decks.inList, decks.filter, decks.faces, (deck) => readiness.get(deck.id)?.ready ?? false, decks.inactive, decks.names);
  return { ...decks, readiness, shown, progression: { ...decks.progression, later } };
}
