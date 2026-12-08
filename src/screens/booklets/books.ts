// The books the reader opens. One stored PDF per book; a later campaign adds its own id (architecture: Persistence). A campaign
// opens the book its data names (`bookletId`, data/campaigns): the Fellowship its MEC109 book, Mirkwood Paths the Learn to Play,
// The Dark of Mirkwood its own rulebook, Dream-chaser the Campaign Expansion's (MEC111), Ered Mithrin its (MEC115), Angmar Awakened its (MEC108), The Two Towers its (MEC112), The Return of the King its (MEC113).
// A fan-made book names its publisher (docs/brief.md, Fan-made content): the rules sheet of a fan-made set with built scenarios. The Rules tab lists it only where the screens show fan-made content,
// and only a build that packs fan-made content carries it (scripts/build/pack-booklets.ts).
export const BOOKLETS = [
  { id: "fellowship-of-the-ring", name: "Fellowship of the Ring campaign book" },
  { id: "learn-to-play", name: "Learn to Play" },
  { id: "rules-reference", name: "Rules Reference" },
  { id: "the-dark-of-mirkwood", name: "The Dark of Mirkwood rulebook" },
  { id: "dream-chaser", name: "Dream-chaser campaign rulebook" },
  { id: "ered-mithrin", name: "Ered Mithrin campaign rulebook" },
  { id: "angmar-awakened", name: "Angmar Awakened campaign rulebook" },
  { id: "the-two-towers", name: "The Two Towers campaign rulebook" },
  { id: "the-return-of-the-king", name: "The Return of the King campaign rulebook" },
  { id: "alep-children-of-eorl", name: "Children of Eorl rules sheet", publisher: "alep" },
] as const satisfies readonly { id: string; name: string; publisher?: string }[];

export type Booklet = { readonly id: BookletId; readonly name: string; readonly publisher?: string };

/** The official books, in the list's order. */
export const OFFICIAL_BOOKLETS: readonly Booklet[] = BOOKLETS.filter((book: Booklet) => book.publisher === undefined);

/** The fan-made books, in the list's order. */
export const FAN_MADE_BOOKLETS: readonly Booklet[] = BOOKLETS.filter((book: Booklet) => book.publisher !== undefined);

export type BookletId = (typeof BOOKLETS)[number]["id"];

export function isBookletId(value: string): value is BookletId {
  return BOOKLETS.some((book) => book.id === value);
}

export function bookletName(id: string): string {
  return BOOKLETS.find((book) => book.id === id)?.name ?? id;
}

export const BOOKLET_DIRECTORY = "booklets";

/** Path of a book's stored file, relative to the document directory. */
export function bookletPath(id: string): string {
  return `${BOOKLET_DIRECTORY}/${id}.pdf`;
}

/**
 * The page to open on. A scenario's recorded page index wins when it exists, and otherwise the saved last page. The page
 * is clamped into the book. The registry (data/campaigns, bookletPages) records a page for a scenario whose setup span is
 * in data/rules/index.json; a scenario without one passes none.
 */
export function startPage(scenarioPage: number | null | undefined, lastPage: number, pageCount: number): number {
  const wanted = scenarioPage != null && scenarioPage >= 1 ? scenarioPage : lastPage;
  return Math.min(Math.max(1, Math.floor(wanted)), Math.max(1, pageCount));
}
