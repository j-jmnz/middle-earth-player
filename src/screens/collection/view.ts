// What the Collection screen says (docs/design-system.md, Collection): the list under its headings, each row's line and the tally
// over the list. Pure, so the words are tested without a screen.
import { wordsNow, type Words } from "../../ui/words";
import { collectionHeadings, printedIn, type CollectionSet, type PrintedRow, type SetOwnership } from "../../catalog/collection";


// The headings and the detail lines data/collection.json holds, by their text, as the table says them; any other text (a new heading) shows as the data gives it.
function headingWord(heading: string, w: Words): string {
  const known: Readonly<Record<string, string>> = { "Core Set": w.coHeadCore, Cycles: w.scnGroupCycles, Saga: w.coHeadSaga, "Starter Decks": w.coHeadStarters, Other: w.coHeadOther };
  return known[heading] ?? heading;
}

function detailWord(detail: string | null, w: Words): string | null {
  const known: Readonly<Record<string, string>> = { "Or the Hero Expansion": w.coDetailHero, "Or the three revised ones": w.coDetailRevised, "Print-on-demand scenario": w.coDetailPod };
  return detail == null ? null : (known[detail] ?? detail);
}

/** A pack of a Collection row: its name and how many deck-legal cards are printed in it. */
export type CollectionPack = { code: string; name: string; cards: number };

/** A row of the Collection list: a switch of data/collection.json cut to its packs that hold a deck-legal card. */
export type CollectionEntry = {
  id: string;
  label: string;
  // The year, or the revised product that holds the same cards.
  detail: string | null;
  packs: readonly CollectionPack[];
  // The codes of `packs`, in their order.
  codes: readonly string[];
  // A card counts once, in however many of the packs it is printed.
  cards: number;
};

// A note is a line under a heading (a publisher's "Made by fans" line).
export type CollectionRow = { kind: "heading"; title: string } | { kind: "note"; text: string } | { kind: "set"; entry: CollectionEntry };

/** How many deck-legal cards each set holds: a card counts in every set one of its printings is in. */
export function setCardCounts(rows: readonly PrintedRow[], sets: readonly CollectionSet[]): ReadonlyMap<string, number> {
  const setsOfPack = new Map<string, string[]>();
  for (const set of sets) for (const code of set.packs) setsOfPack.set(code, [...(setsOfPack.get(code) ?? []), set.id]);
  const counts = new Map<string, number>(sets.map((set) => [set.id, 0]));
  for (const row of rows) {
    const ids = new Set(printedIn(row).flatMap((code) => setsOfPack.get(code) ?? []));
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** How many deck-legal cards are printed in each pack. */
export function packCardCounts(rows: readonly PrintedRow[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) for (const code of new Set(printedIn(row))) counts.set(code, (counts.get(code) ?? 0) + 1);
  return counts;
}

/**
 * The rows of the Collection list under their headings, in the file's order. A pack with no deck-legal card is left out, and so is
 * a set with none (a Campaign Expansion): there is nothing of theirs to build with. A set left with one pack of several is that
 * pack's row, under the pack's name.
 */
export function collectionRows(sets: readonly CollectionSet[], rows: readonly PrintedRow[], packNames: ReadonlyMap<string, string>, w: Words = wordsNow()): CollectionRow[] {
  const perPack = packCardCounts(rows);
  const perSet = setCardCounts(rows, sets);
  const out: CollectionRow[] = [];
  for (const group of collectionHeadings(sets)) {
    const entries: CollectionEntry[] = [];
    for (const set of group.sets) {
      const packs = set.packs.flatMap((code) => {
        const cards = perPack.get(code) ?? 0;
        return cards > 0 ? [{ code, name: packNames.get(code) ?? code, cards }] : [];
      });
      const only = packs.length === 1 ? packs[0] : undefined;
      if (packs.length === 0) continue;
      entries.push({
        id: set.id,
        label: only && set.packs.length > 1 ? only.name : set.name,
        detail: detailWord(set.detail, w),
        packs,
        codes: packs.map((pack) => pack.code),
        cards: perSet.get(set.id) ?? 0,
      });
    }
    if (entries.length === 0) continue;
    out.push({ kind: "heading", title: headingWord(group.heading, w) });
    for (const entry of entries) out.push({ kind: "set", entry });
  }
  return out;
}

/** "75 cards". Every card the Collection counts is a deck-legal player card. */
function cardWords(count: number, w: Words): string {
  return w.coCards({ formatted: count.toLocaleString(w.coLocale), count });
}

function lowerFirst(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

/**
 * A row's line: what it holds, then its card count. "7 packs, or the Hero Expansion · 75 cards", "3 of 7 packs · 75 cards" while
 * only some are owned, "2020 · 73 cards" for a row of one pack.
 */
export function entryLine(entry: CollectionEntry, ownership: SetOwnership, notOwned: ReadonlySet<string>, w: Words = wordsNow()): string {
  const parts: string[] = [];
  if (ownership === "some") {
    parts.push(w.coSomePacks({ owned: entry.codes.filter((code) => !notOwned.has(code)).length, total: entry.codes.length }));
  } else if (entry.codes.length > 1) {
    parts.push(entry.detail ? w.coPacksDetail({ count: entry.codes.length, detail: lowerFirst(entry.detail) }) : w.coPacks({ count: entry.codes.length }));
  } else if (entry.detail) {
    parts.push(entry.detail);
  }
  parts.push(cardWords(entry.cards, w));
  return parts.join(" · ");
}

/** The line over the list: "653 of 853 cards", or "Everything owned · 853 cards". */
export function collectionTally(ownedCards: number, cards: number, w: Words = wordsNow()): string {
  if (ownedCards >= cards) return w.coEverythingOwned({ cards: cardWords(cards, w) });
  return w.coOfCards({ owned: ownedCards.toLocaleString(w.coLocale), cards: cardWords(cards, w) });
}

/** Card titles as a sentence's list: "A, B and C", the first five and "and N more" past them. `titles` has no repeat. */
export function titleList(titles: readonly string[], w: Words = wordsNow()): string {
  const shown = titles.length > 5 ? [...titles.slice(0, 5), w.coMoreTitles({ count: titles.length - 5 })] : titles;
  return shown.length === 1 ? (shown[0] ?? "") : `${shown.slice(0, -1).join(", ")} ${w.listAnd} ${shown.at(-1)}`;
}

/**
 * The deck editor's note on the cards outside the collection, by title, in deck order: "3 cards are not in your collection: Bow of the
 * Galadhrim, Elven Light and A Light in the Dark." Past five titles the rest are counted. Null when every card is owned.
 */
export function notOwnedNote(names: readonly string[], collection: string | null = null, w: Words = wordsNow()): string | null {
  const titles = [...new Set(names)];
  if (titles.length === 0) return null;
  const list = titleList(titles, w);
  // `collection`: the name of the collection the deck reads, while the player keeps several; "your collection" while there is one.
  return w.coNotOwnedNote({ count: titles.length, list, collection });
}

/** The deck editor's note on the cards of later packs in a deck of a progression's list: "2 cards are from later packs: A and B." Null when there are none. */
export function laterPackNote(names: readonly string[], w: Words = wordsNow()): string | null {
  const titles = [...new Set(names)];
  return titles.length === 0 ? null : w.progLaterNote({ count: titles.length, list: titleList(titles, w) });
}

/** A fan-made pack with its publisher, and a deck-legal card printed in one (the rows the Collection counts a set's cards from). */
export type FanMadePackRow = { code: string; name: string; publisher: string; box: string | null };
export type FanMadeCardRow = PrintedRow & { originVersion: string | null };

/**
 * The fan-made side of the Collection list: each publisher's name as a heading with the line that says its sets are not official (`notOfficial`), then a row for each of its sets (a
 * pack) that holds a deck-legal card, with its box and the version of the release the cards were read from ("Player cards of Oaths of the Rohirrim · Version 2026-12-06 · 21 cards").
 * A set with no box of its own says "Player cards" alone ("Player cards · Version 2026-12-06 · 21 cards").
 * A set is one switch and starts off (the save keeps the ones on).
 */
export function fanMadeRows(
  packs: readonly FanMadePackRow[],
  rows: readonly FanMadeCardRow[],
  words: { publisherName: (id: string) => string; setName: (packName: string) => string; notOfficial: string },
  w: Words = wordsNow(),
): CollectionRow[] {
  const { publisherName, setName, notOfficial } = words;
  const perPack = packCardCounts(rows);
  const out: CollectionRow[] = [];
  for (const publisher of new Set(packs.map((pack) => pack.publisher))) {
    const entries: CollectionEntry[] = packs.flatMap((pack) => {
      const cards = perPack.get(pack.code) ?? 0;
      if (pack.publisher !== publisher || cards === 0) return [];
      const version = rows.find((row) => printedIn(row).includes(pack.code))?.originVersion ?? null;
      const detail = [pack.box ? w.coPlayerCardsOf({ box: pack.box }) : w.coPlayerCards, version ? w.coVersion({ version }) : null].filter((part) => part != null).join(" · ");
      return [{ id: `fan-made-${pack.code}`, label: setName(pack.name), detail, packs: [{ code: pack.code, name: setName(pack.name), cards }], codes: [pack.code], cards }];
    });
    if (entries.length === 0) continue;
    out.push({ kind: "heading", title: publisherName(publisher) }, { kind: "note", text: notOfficial });
    for (const entry of entries) out.push({ kind: "set", entry });
  }
  return out;
}

/** The line over the fan-made list: "No fan-made set is on", "1 of 2 sets on", "Every fan-made set is on". */
export function fanMadeTally(on: number, sets: number, w: Words = wordsNow()): string {
  if (on === 0) return w.coNoneOn;
  if (on >= sets) return sets === 1 ? w.coTheSetOn : w.coEverySetOn;
  return w.coSetsOn({ on, sets });
}

/**
 * The rows as `count` columns for a wide screen: each heading with its rows stays whole, the groups keep their order, and the tallest
 * column is as short as that allows. Never more columns than groups.
 */
export function collectionColumns(rows: readonly CollectionRow[], count: number): CollectionRow[][] {
  const groups: CollectionRow[][] = [];
  for (const row of rows) {
    if (row.kind === "heading" || groups.length === 0) groups.push([row]);
    else groups.at(-1)?.push(row);
  }
  // The best split of the groups from `from` on into `left` columns: its tallest column, then the columns.
  const split = (from: number, left: number): { tall: number; columns: CollectionRow[][] } => {
    if (left <= 1 || groups.length - from <= 1) {
      const column = groups.slice(from).flat();
      return { tall: column.length, columns: column.length > 0 ? [column] : [] };
    }
    let best = split(from, 1);
    for (let end = from + 1; end < groups.length; end += 1) {
      const head = groups.slice(from, end).flat();
      const rest = split(end, left - 1);
      const tall = Math.max(head.length, rest.tall);
      if (tall < best.tall) best = { tall, columns: [head, ...rest.columns] };
    }
    return best;
  };
  return split(0, count).columns;
}
