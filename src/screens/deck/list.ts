import { columnsFor, gutter, type SizeClass } from "../../ui/size-class";
import { searchFold } from "../kit/fold";
import { type SpanishNames } from "../../play/cards/spanish/card-names.ts";
import { SPHERE_ORDER } from "../../ui/icon-map";
import { traitTokens } from "../../catalog/deck-save";
import { sessionSetting } from "../data/session-setting.ts";
import type { StatRange } from "../pool/stats";
import { fanMadeShown } from "../data/fan-made";
import { fanMadeCopies, startingThreat } from "./status";
import { wordsNow, type Words } from "../../ui/words";

// The deck list's filter and view. Filtering runs in memory on the decks the list already read. The chips hold Favourites, the status and the
// sphere; the Filter sheet (deck/filter-sheet.tsx) holds what describes a deck as a whole: its starting threat, a trait its heroes
// share and whether the app applies every card in it. A card's own cost or stats are the card pool's, not a deck's.

export type DeckListStatus = "all" | "ready" | "unready";

/** The decks the list keeps by their cards' origin: every deck, the ones with no fan-made card, or the ones with at least one (docs/brief.md, Fan-made content). */
export type DeckListSource = "any" | "official" | "fan-made";

export type DeckListFilter = {
  query: string;
  // Only the decks the player starred.
  favourites: boolean;
  source: DeckListSource;
  status: DeckListStatus;
  // A deck matches when one of its heroes is of this sphere.
  sphere: string | null;
  // The heroes' threat added up (startingThreat) is in this range; a deck with no heroes has none and is left out while it is set.
  threat: StatRange;
  // A deck matches when one of its heroes has this trait.
  trait: string | null;
  // Only the decks with no hero or card whose text the app does not apply.
  applied: boolean;
};

export const emptyDeckListFilter: DeckListFilter = { query: "", favourites: false, source: "any", status: "all", sphere: null, threat: { min: null, max: null }, trait: null, applied: false };

type ListedDeck = { id: string; name: string; heroes: readonly string[]; cards?: readonly { code: string }[]; favourite?: boolean };
type HeroFacts = ReadonlyMap<string, { name: string; sphereCode: string | null; sphereName?: string | null; threat?: number | null; traits?: string | null; origin?: string | null }>;

const NONE: ReadonlySet<string> = new Set();

function inThreat(deck: ListedDeck, range: StatRange, heroes: HeroFacts): boolean {
  if (range.min == null && range.max == null) return true;
  const threat = startingThreat(deck.heroes, heroes);
  if (threat == null) return false;
  return (range.min == null || threat >= range.min) && (range.max == null || threat <= range.max);
}

/**
 * The decks that match: the search names the deck or one of its heroes; Favourites, status, sphere and the sheet's fields narrow it. Order is
 * kept. `inactive` is the codes whose text the app does not apply (notAppliedIn), read by Applied only.
 */
export function filterDecks<T extends ListedDeck>(decks: readonly T[], filter: DeckListFilter, heroes: HeroFacts, ready: (deck: T) => boolean, inactive: ReadonlySet<string> = NONE, spanish: SpanishNames | null = null): T[] {
  // While the card text is Spanish a hero is found by either name, accents and case ignored.
  const fold = spanish ? searchFold : (name: string) => name.toLowerCase();
  const query = fold(filter.query.trim());
  return decks.filter((deck) => {
    if (query.length > 0) {
      const names = [deck.name, ...deck.heroes.flatMap((code) => [heroes.get(code)?.name ?? "", spanish?.get(code) ?? ""])];
      if (!names.some((name) => fold(name).includes(query))) return false;
    }
    if (filter.favourites && !deck.favourite) return false;
    if (filter.source !== "any" && deckHoldsFanMade(deck, heroes) !== (filter.source === "fan-made")) return false;
    if (filter.status === "ready" && !ready(deck)) return false;
    if (filter.status === "unready" && ready(deck)) return false;
    if (filter.sphere && !deck.heroes.some((code) => heroes.get(code)?.sphereCode === filter.sphere)) return false;
    if (!inThreat(deck, filter.threat, heroes)) return false;
    const trait = filter.trait;
    if (trait && !deck.heroes.some((code) => traitTokens(heroes.get(code)?.traits ?? null).includes(trait))) return false;
    if (filter.applied && [...deck.heroes, ...(deck.cards ?? []).map((card) => card.code)].some((code) => inactive.has(code))) return false;
    return true;
  });
}

/**
 * The decks in list order with the group headings among them: while the list shows favourites and other decks, Favourites heads
 * the first and Other decks the second; with one group only there is no heading. `shown` holds the favourites first (listDecks).
 */
export function deckListGroups<T extends { favourite?: boolean }>(shown: readonly T[], w: Words = wordsNow()): ({ kind: "heading"; key: string; title: string } | { kind: "deck"; deck: T })[] {
  const headed = shown.some((deck) => deck.favourite) && shown.some((deck) => !deck.favourite);
  return shown.flatMap((deck, at) => {
    const item = { kind: "deck" as const, deck };
    if (headed && at === 0) return [{ kind: "heading" as const, key: "heading-favourites", title: w.dlFavourites }, item];
    if (headed && !deck.favourite && shown[at - 1]?.favourite) return [{ kind: "heading" as const, key: "heading-others", title: w.dlOtherDecks }, item];
    return [item];
  });
}

/** The traits of the heroes in these decks, A to Z: the sheet's Hero trait chips. */
export function deckListTraits(decks: readonly ListedDeck[], heroes: HeroFacts): string[] {
  const traits = new Set<string>();
  for (const deck of decks) for (const code of deck.heroes) for (const trait of traitTokens(heroes.get(code)?.traits ?? null)) traits.add(trait);
  return [...traits].sort((left, right) => left.localeCompare(right));
}

/** The starting threats of these decks, low to high: the sheet's threat chips. */
export function deckListThreats(decks: readonly ListedDeck[], heroes: HeroFacts): number[] {
  const threats = new Set<number>();
  for (const deck of decks) {
    const threat = startingThreat(deck.heroes, heroes);
    if (threat != null) threats.add(threat);
  }
  return [...threats].sort((left, right) => left - right);
}

/** How many of the sheet's fields are set, for the Filter button's badge. On a `small` phone the sheet holds the sphere and the source too. */
export function deckFilterCount(filter: DeckListFilter, small = false): number {
  const moved = small ? (filter.sphere !== null ? 1 : 0) + (filter.source !== "any" ? 1 : 0) : 0;
  return moved + (filter.threat.min != null || filter.threat.max != null ? 1 : 0) + (filter.trait ? 1 : 0) + (filter.applied ? 1 : 0);
}

/** The spheres of the heroes in these decks, in the game's order, with their printed names: the list's sphere chips. */
export function deckListSpheres(decks: readonly ListedDeck[], heroes: HeroFacts): { code: string; name: string }[] {
  const present = new Map<string, string>();
  for (const deck of decks) {
    for (const code of deck.heroes) {
      const hero = heroes.get(code);
      if (hero?.sphereCode && !present.has(hero.sphereCode)) present.set(hero.sphereCode, hero.sphereName ?? hero.sphereCode);
    }
  }
  const rank = (sphere: string) => {
    const at = SPHERE_ORDER.indexOf(sphere);
    return at < 0 ? SPHERE_ORDER.length : at;
  };
  return [...present]
    .sort(([left], [right]) => rank(left) - rank(right) || left.localeCompare(right))
    .map(([code, name]) => ({ code, name }));
}

function deckHoldsFanMade(deck: ListedDeck, facts: HeroFacts): boolean {
  return fanMadeCopies({ heroes: deck.heroes, cards: deck.cards ?? [] }, facts) > 0;
}

/** Whether the list offers the Official only and With fan-made chips: the app offers fan-made content (fanMadeShown) and a deck in the list holds a fan-made card. */
export function deckListHasFanMade(decks: readonly ListedDeck[], facts: HeroFacts): boolean {
  return fanMadeShown() && decks.some((deck) => deckHoldsFanMade(deck, facts));
}

export function deckListFiltered(filter: DeckListFilter): boolean {
  return filter.query.trim().length > 0 || filter.favourites || filter.status !== "all" || filter.source !== "any" || filter.sphere !== null || deckFilterCount(filter) > 0;
}

// Cards: the hero pictures above each deck. List: one compact row per deck. Kept while the app is open. Until the player picks one, each
// screen shows its own default (the briefing's picker shows rows in a large window).
export type DeckListView = "Cards" | "List";

const deckListView = sessionSetting<DeckListView | null>(null);

export const setDeckListView = (view: DeckListView) => deckListView.set(view);
export const getDeckListView = (): DeckListView => deckListView.get() ?? "Cards";

/** The view the player picked, else `fallback` ("Cards" when a screen names none). */
export function useDeckListView(fallback?: DeckListView): DeckListView {
  const chosen = deckListView.useValue();
  return chosen ?? fallback ?? "Cards";
}

/** The gap between two covers in the Cards view's grid, in Medium's points. */
export const COVER_GAP = 12;
const COVER_TARGET = 300;

/**
 * How the deck list lays out in a list `width` wide (screen points, UI scale `s`): the Cards view is a grid of covers about 300 wide
 * (one column in compact, so a phone is as it was), the List view a reading column centred by `inset` on each side
 * (docs/design-system.md, Decks; Tablets). The rows that are not decks span every column.
 */
export function deckListLayout(width: number, size: SizeClass, view: DeckListView, s = 1): { columns: number; inset: number } {
  if (view === "List") return { columns: 1, inset: gutter(width, size, "readable", s) };
  return { columns: size === "compact" ? 1 : columnsFor(width, COVER_TARGET, COVER_GAP, s, 1), inset: 0 };
}
