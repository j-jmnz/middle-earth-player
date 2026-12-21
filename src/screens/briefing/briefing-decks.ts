// The saved decks the briefing's seats pick from (docs/brief.md, Deckbuilding): read in the Decks tab's order, narrowed to the open deck list,
// with the Ring-bearer candidates, the hero faces, readiness and the one filter every seat's list shares.
import { and, eq, like } from "drizzle-orm";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { printedIn } from "../../catalog/collection";
import { cards, packs } from "../../catalog/schema";
import { deckListHasFanMade, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, type DeckListFilter } from "../deck/list";
import { useOpenListDecks } from "../deck/deck-lists-store";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { deckReadiness, type DeckFace, type DeckReadiness } from "../deck/status";
import { deckFaces, listDecks, notAppliedIn, type SavedDeck } from "../deck/store";
import { starterSeedReason, starterSeedStatus, subscribeStarterSeed, type StarterSeed } from "../deck/starter-decks";
import { useDatabases } from "../data/databases";
import { poolOf } from "../pool/cache";
import { laterCards } from "../progression/briefing";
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
  // A saved deck holds a fan-made card: the list's bar then offers Official only and With fan-made.
  fanMade: boolean;
  // The codes whose printed text the app does not apply (src/play/cards/not-applied.ts), and each card's type for its loss words.
  inactive: ReadonlySet<string>;
  typeOf: (code: string) => string | null;
  // Set while the briefing is a progression's (docs/design-system.md, Briefing): the one list the picker shows, the line that says up to which step its cards go, and for each deck the count of its
  // cards outside the pool (a deck with some is not ready: its row says so and offers Edit deck). Null on every other briefing.
  progression: { list: string; note: string; later: ReadonlyMap<string, number> } | null;
};

/** The deck list and pool a progression's briefing is held to: its deck list's id, the packs of its step and the step's name. */
export type BriefingProgression = { list: string; pool: ReadonlySet<string>; through: string };

/**
 * The saved decks in the Decks tab's order (read again on focus, so a deck finished through Open in Decks comes back
 * ready, and once the starter decks are inserted), the Ring-bearer candidates, the hero faces, readiness and the filter.
 */
// `extraHeroes`: heroes outside every saved deck whose faces the seats show (a campaign's hero swaps, src/campaign/heroes/hero-swaps.ts).
export function useBriefingDecks(saga: boolean, extraHeroes?: readonly string[], held?: BriefingProgression): BriefingDecks {
  const w = useWords();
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
  // A progression's briefing counts, for each deck, the cards no pack of the pool prints (the gate of the deal, src/campaign/progression/pool.ts); such a deck is not ready to play.
  const later = useMemo(() => {
    if (!held) return null;
    const printed = poolOf(catalog).everyByCode;
    return laterCards(savedDecks, held.pool, (code) => {
      const row = printed.get(code);
      return row ? printedIn(row) : undefined;
    });
  }, [catalog, savedDecks, held]);
  const readiness = useMemo(
    () =>
      new Map(
        savedDecks.map((deck) => {
          const outside = later?.get(deck.id);
          return [deck.id, outside ? { ready: false, text: w.progDeckRefused({ count: outside }) } : deckReadiness(deck, faces, saga, deckMinimum(deck, casual), w)];
        }),
      ),
    [savedDecks, faces, saga, casual, w, later],
  );
  const [filter, setFilter] = useState<DeckListFilter>(emptyDeckListFilter);
  // The picker opens on the deck list the player had open last (docs/brief.md, Deckbuilding).
  const { listed: inList, savedIds, open: openList } = useOpenListDecks(savedDecks, held?.list ?? null);
  const spheres = useMemo(() => deckListSpheres(inList, faces), [inList, faces]);
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const threats = useMemo(() => deckListThreats(inList, faces), [inList, faces]);
  const traits = useMemo(() => deckListTraits(inList, faces), [inList, faces]);
  const fanMade = useMemo(() => deckListHasFanMade(inList, faces), [inList, faces]);
  const shown = useMemo(() => filterDecks(inList, filter, faces, (deck) => readiness.get(deck.id)?.ready ?? false, inactive), [inList, filter, faces, readiness, inactive]);
  const typeOf = useCallback((code: string) => faces.get(code)?.typeCode ?? null, [faces]);
  const progression = held && later ? { list: held.list, note: w.progOnlyUpTo({ step: held.through }), later } : null;
  return { savedDecks, seeded, seedReason, candidates, faces, readiness, inList, openList, savedIds, filter, setFilter, spheres, threats, traits, shown, fanMade, inactive, typeOf, progression };
}
