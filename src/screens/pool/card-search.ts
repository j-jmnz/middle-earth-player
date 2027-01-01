// The card search: a query is words (a "quoted phrase" stays one), and every word must hit a field of the card. The ranking is
// exact name, name prefix, a word of the name, trait / type / sphere, the card text, then a one-letter slip in a name word. While the card text is Spanish, a word
// may hit the card's Spanish name, traits, type, sphere or text as well as its English ones, with the same ranks. A symbol of a Spanish text (`[willpower]`) is read by its Spanish word.
import { traitTokens } from "../../catalog/deck-save";
import { spanishSymbol } from "../../play/cards/spanish/spoken";
import { TABLES } from "../../ui/words";
import { sphereLabel, typeLabel } from "../kit/sphere-mark";

import { searchFold, SLIP_MIN, withinOneEdit } from "../kit/fold";

/** What a pool row offers the search; a row without the type, sphere or text names (a test row) matches on what it has. */
export type SearchRow = {
  name: string;
  traits: string | null;
  typeCode?: string | null;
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

/** A card the card text has no Spanish words for: its type and sphere are still found by their Spanish names. */
const NO_WORDS: SpanishSearchRow = { name: null, traits: null, text: null };

/** What a card is searched by beside its English words: nothing with English card text (`words` unread). */
export function spanishRow(words: ReadonlyMap<string, SpanishSearchRow> | undefined, code: string): SpanishSearchRow | undefined {
  return words ? (words.get(code) ?? NO_WORDS) : undefined;
}

// One object of words serves every card without its own, so the index is kept by the row first.
function spanishFields(row: SearchRow, es: SpanishSearchRow): SearchFields {
  const name = searchFold(es.name ?? row.name);
  const type = row.typeName ? typeLabel(row.typeCode ?? "", row.typeName, TABLES.es) : "";
  const sphere = row.sphereName ? sphereLabel(row.sphereName, TABLES.es) : "";
  const text = (es.text ?? "").replace(/\[(\w+)\]/g, (_, word: string) => spanishSymbol(word));
  return { name, nameWords: name.split(" "), tags: searchFold([...traitTokens(es.traits), type, sphere].join(" ")), text: searchFold(text) };
}

/** The row's folded fields, worked out once per row (pool rows are the same objects for a catalog's life). */
export function searchIndexOf(row: SearchRow, es?: SpanishSearchRow): SearchIndex {
  if (es) {
    let byWords = spanishIndexes.get(row);
    if (!byWords) spanishIndexes.set(row, (byWords = new WeakMap()));
    let both = byWords.get(es);
    if (!both) {
      both = { ...searchIndexOf(row), es: spanishFields(row, es) };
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

/** Whether a word of the query is in the card's English name and not in its Spanish one: the list then says the English name too. */
export function matchedByEnglishName(index: SearchIndex, terms: readonly string[]): boolean {
  const es = index.es;
  if (!es) return false;
  const inName = (fields: SearchFields, term: string): boolean => {
    const score = fieldScore(fields, term);
    return score === NAME_PREFIX || score === NAME_WORD || score === FUZZY;
  };
  return terms.some((term) => inName(index, term) && !inName(es, term));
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
