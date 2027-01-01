// The card search: a query is words (a "quoted phrase" stays one), and every word must hit a field of the card. The ranking is
// exact name, name prefix, a word of the name, trait / type / sphere, the card text, then a one-letter slip in a name word. While the card text is Spanish, a word
// may hit the card's Spanish name, traits or text as well as its English ones, with the same ranks (the type and sphere words stay English).
import { traitTokens } from "../../catalog/deck-save";

import { searchFold, SLIP_MIN, withinOneEdit } from "../kit/fold";

/** What a pool row offers the search; a row without the type, sphere or text names (a test row) matches on what it has. */
export type SearchRow = {
  name: string;
  traits: string | null;
  typeName?: string | null;
  sphereName?: string | null;
  text?: string | null;
  errata?: string | null;
};

type SearchFields = {
  name: string;
  nameWords: readonly string[];
  /** Traits, type and sphere, folded and joined by spaces. */
  tags: string;
  text: string;
};

/** The folded fields, and the Spanish ones where the card has them. */
export type SearchIndex = SearchFields & { es?: SearchFields };

/** A card's Spanish words as the search reads them (play/cards/spanish/card-names.ts). */
export type SpanishSearchRow = { name: string | null; traits: string | null; text: string | null };

// A row's index with its Spanish fields, one per pair of row and words: both are the same objects for a catalog's life.
const spanishIndexes = new WeakMap<object, WeakMap<object, SearchIndex>>();

const indexes = new WeakMap<object, SearchIndex>();

/** The row's folded fields, worked out once per row (pool rows are the same objects for a catalog's life). */
export function searchIndexOf(row: SearchRow, es?: SpanishSearchRow): SearchIndex {
  if (es) {
    let byWords = spanishIndexes.get(row);
    if (!byWords) spanishIndexes.set(row, (byWords = new WeakMap()));
    let both = byWords.get(es);
    if (!both) {
      const name = searchFold(es.name ?? row.name);
      both = { ...searchIndexOf(row), es: { name, nameWords: name.split(" "), tags: searchFold(traitTokens(es.traits).join(" ")), text: searchFold(es.text ?? "") } };
      byWords.set(es, both);
    }
    return both;
  }
  let found = indexes.get(row);
  if (!found) {
    const name = searchFold(row.name);
    found = {
      name,
      nameWords: name.split(" "),
      tags: searchFold([...traitTokens(row.traits), row.typeName ?? "", row.sphereName ?? ""].join(" ")),
      text: searchFold(row.errata ?? row.text ?? ""),
    };
    indexes.set(row, found);
  }
  return found;
}

/** The query's words, folded: whitespace separates them, a quoted phrase is one. Empty when nothing searchable is typed. */
export function searchTerms(query: string): string[] {
  const terms: string[] = [];
  for (const match of query.matchAll(/"([^"]*)"|(\S+)/g)) {
    const term = searchFold(match[1] ?? match[2] ?? "");
    if (term.length > 0) terms.push(term);
  }
  return terms;
}

// Where a field has the term at the start of any of its words (a phrase starts at a word too).
function atWordStart(field: string, term: string): boolean {
  return field.startsWith(term) || field.includes(` ${term}`);
}

const EXACT = 0;
const NAME_PREFIX = 1;
const NAME_WORD = 2;
const TAG = 3;
const TEXT = 4;
const FUZZY = 5;

function fieldScore(index: SearchFields, term: string): number | null {
  if (index.name.startsWith(term)) return NAME_PREFIX;
  if (atWordStart(index.name, term)) return NAME_WORD;
  if (atWordStart(index.tags, term)) return TAG;
  if (index.text.includes(term)) return TEXT;
  if (term.length >= SLIP_MIN && !term.includes(" ") && index.nameWords.some((word) => withinOneEdit(term, word))) return FUZZY;
  return null;
}

// The better of the two languages.
function termScore(index: SearchIndex, term: string): number | null {
  const score = fieldScore(index, term);
  if (!index.es) return score;
  const spanish = fieldScore(index.es, term);
  return score === null ? spanish : spanish === null ? score : Math.min(score, spanish);
}

/** The card's rank for the query (0 is best), or null when a word of it hits nothing. The terms may be passed worked out (searchTerms). */
export function matchCard(index: SearchIndex, query: string | readonly string[]): number | null {
  const terms = typeof query === "string" ? searchTerms(query) : query;
  if (terms.length === 0) return null;
  const typed = terms.join(" ");
  if (typed === index.name || typed === index.es?.name) return EXACT;
  let worst = EXACT;
  for (const term of terms) {
    const score = termScore(index, term);
    if (score == null) return null;
    if (score > worst) worst = score;
  }
  return worst;
}
