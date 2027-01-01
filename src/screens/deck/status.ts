import { byShownName, shownNameOf, type ShownName } from "../../play/cards/spanish/card-names.ts";
import { deckReadyRefusal, encounterKeywordCodes } from "../../catalog/deck-ready";
import { DECK_MINIMUM, formatDeckRefusal, outsideDeckType, type DeckSaveCard, type DeckSaveRefusal } from "../../catalog/deck-save";
import { lootCodes, lootRuleOf, lootWords, type LootRule } from "../../catalog/loot";
import { EFFECTS } from "../../effects";
import { wordsNow, type Words } from "../../ui/words";
import { fanMadeShown, namesWords, publisherName } from "../data/fan-made";

// What the deck screens say about a deck: whether it is ready to play, its counts, and its cards grouped by type. A deck
// saves at any stage (user decision, 2026-10-25); the deckbuilding rules decide whether it is ready, and the briefing does
// not offer a deck that is not.

export type DeckFace = DeckSaveCard & {
  code: string;
  typeName: string;
  sphereName: string | null;
  imagesrc: string | null;
  threat: number | null;
  // The printed text, for the "not applied" check (src/play/cards/not-applied.ts). Optional: a face built elsewhere may lack it.
  text?: string | null;
  // The printed cost ("2", "X", "-"), for the editor's cost curve. Optional for the same reason.
  cost?: string | null;
  // The publisher's id of a fan-made card; null on an official one (src/catalog/origin.ts). Optional for the same reason.
  origin?: string | null;
};

export type DeckContent = {
  name: string;
  heroes: readonly string[];
  cards: readonly { code: string; count: number }[];
  // The side deck, where a contract finds what it chooses "from your collection" (src/catalog/loot.ts). Empty when absent.
  side?: readonly { code: string; count: number }[];
};

// Every count and check below takes the deck's `minimum` (minimum.ts, deckMinimum): 50 where the caller names none.

// What a deck line needs of a card to count it: its type.
type CountFaces = ReadonlyMap<string, Pick<DeckSaveCard, "typeCode">>;

/** Every copy in the list, whatever its type: a heading's count (Contracts · 1) and the side deck. */
export function cardCopies(cards: DeckContent["cards"]): number {
  return cards.reduce((sum, card) => sum + card.count, 0);
}


/**
 * The deck's cards against its minimum (rr.deckbuilding), as the ready check counts them: a contract and a player objective are no deck cards (deck-save.ts),
 * and a card with the Encounter keyword does not count toward the minimum (hrd.encounter-keyword, deck-ready.ts).
 */
export function deckCardCount(cards: DeckContent["cards"], faces: CountFaces): number {
  const encounter = encounterKeywordCodes(EFFECTS);
  return cards.reduce((sum, card) => sum + (outsideDeckType(faces.get(card.code)?.typeCode) || encounter.has(card.code) ? 0 : card.count), 0);
}

/**
 * The first rule the deck breaks (rr.deckbuilding), or null when it is ready to play. The name is not a rule. A contract that builds a
 * loot deck (The Burglar's Turn) also needs its cards in the side deck (src/catalog/loot.ts).
 */
export function deckRefusal(deck: DeckContent, faces: ReadonlyMap<string, DeckSaveCard>, minimum: number = DECK_MINIMUM): DeckSaveRefusal | null {
  return deckReadyRefusal(deck.heroes, deck.cards, faces, EFFECTS, deck.side ?? [], minimum);
}

/** The loot deck the deck's contract builds from its side deck (The Burglar's Turn), or null when it has no such contract. */
export function deckLootRule(cards: DeckContent["cards"]): LootRule | null {
  return lootRuleOf(EFFECTS, cards.map((card) => card.code));
}

/**
 * The line under the side deck's heading in the editor: what the deck's contract takes from it and how much of it is there
 * ("The Burglar's Turn takes its loot deck from here: 14 different Item or Artifact attachments, 9 so far."), or what a side deck is.
 */
export function sideDeckNote(loot: LootRule | null, side: DeckContent["cards"], faces: ReadonlyMap<string, DeckSaveCard>, w: Words = wordsNow(), shown: ShownName = shownNameOf(null)): string {
  if (!loot) return w.dkSideNote;
  const english = faces.get(loot.cardCode)?.name;
  const name = english === undefined ? w.dkTheContract : shown(loot.cardCode, english);
  const found = lootCodes(loot, side, faces).length;
  const extra = found - loot.size;
  return w.dkLootNote({ name, loot: lootWords(loot), found, extra: extra > 0 ? extra : 0 });
}

// A ready deck has no words (nothing on the deck screens says it is ready): `text` is what a deck that is not ready still needs.
export type DeckReadiness = { ready: true; text: string } | { ready: false; text: string };

/**
 * One sentence for the list, the editor and the briefing. A short deck says how many cards it still needs. Outside a saga
 * (`saga` false: the briefing of a campaign or box that is not one) a Fellowship-sphere hero makes the deck not ready too
 * (mec109.the-fellowship-sphere).
 */
export function deckReadiness(deck: DeckContent, faces: ReadonlyMap<string, DeckSaveCard>, saga = true, minimum: number = DECK_MINIMUM, w: Words = wordsNow(), shown: ShownName = shownNameOf(null)): DeckReadiness {
  if (!saga) {
    const code = deck.heroes.find((hero) => faces.get(hero)?.sphereCode === "fellowship");
    const fellowship = faces.get(code ?? "");
    if (code !== undefined && fellowship) return { ready: false, text: w.dkFellowshipOnly({ name: shown(code, fellowship.name) }) };
  }
  const refusal = deckRefusal(deck, faces, minimum);
  if (!refusal) return { ready: true, text: "" };
  // "At least 50 cards." (100 with A Perilous Voyage): a contract and an Encounter card are not counted (deckCardCount).
  const short = /^At least (\d+) cards\.$/.exec(refusal.rule);
  if (short) {
    const missing = Number(short[1]) - deckCardCount(deck.cards, faces);
    return { ready: false, text: w.dkNeedsMore({ missing }) };
  }
  if (refusal.rule === "At least one hero.") return { ready: false, text: w.dkNeedsHero };
  // A rule that names a card names it by the name the screens show.
  // Two cards can share a name, so the refusal's code is read first.
  const named = refusal.cardCode ?? [...faces].find(([, face]) => face.name === refusal.cardName)?.[0];
  return { ready: false, text: formatDeckRefusal(named == null || refusal.cardName == null ? refusal : { ...refusal, cardName: shown(named, refusal.cardName) }) };
}

/** "3 heroes · 47 of 50 cards"; "3 heroes · 47 cards, As printed" for a deck with a size mark (deckSizeMark), so the spoken count says it too. */
export function deckCountLine(deck: Pick<DeckContent, "heroes" | "cards">, faces: CountFaces, minimum: number = DECK_MINIMUM, w: Words = wordsNow()): string {
  const total = deckCardCount(deck.cards, faces);
  const cards = total < minimum ? w.dkCountOf({ total, minimum }) : w.cardsCount({ count: total });
  const mark = total >= minimum && total < DECK_MINIMUM ? `, ${minimum === 0 ? w.dkAsPrinted : w.dkCasualSize}` : "";
  return `${w.dkHeroes({ count: deck.heroes.length })} · ${cards}${mark}`;
}

/** The deck button's count beside the pool: "12 / 50" against the deck's minimum, or "47" alone for a printed list, which has none. */
export function deckButtonCount(total: number, minimum: number): string {
  return minimum > 0 ? `${total} / ${minimum}` : String(total);
}

/** The side deck's count: "12 cards", or "9 of 14 loot" while the deck's contract builds a loot deck from it ("16 loot, 14 kept" past the
 * size: the player leaves the rest out at Setup). */
export function sideDeckLine(count: number, loot: { found: number; size: number } | null, w: Words = wordsNow()): string {
  if (loot && loot.found > loot.size) return w.plLootKept({ found: loot.found, size: loot.size });
  if (loot) return w.plLootOf({ found: loot.found, size: loot.size });
  return w.cardsCount({ count });
}

/** "48 of 50 cards" while the deck is short of its minimum, else null. */
export function deckShortLine(deck: Pick<DeckContent, "cards">, faces: CountFaces, minimum: number = DECK_MINIMUM, w: Words = wordsNow()): string | null {
  const total = deckCardCount(deck.cards, faces);
  return total < minimum ? w.dkCountOf({ total, minimum }) : null;
}

/** "47 cards · As printed" or "42 cards · Casual size" for a deck under 50 that is not short of its own minimum (a printed list has none), else null. */
export function deckSizeMark(deck: Pick<DeckContent, "cards">, faces: CountFaces, minimum: number, w: Words = wordsNow()): string | null {
  const total = deckCardCount(deck.cards, faces);
  if (total < minimum || total >= DECK_MINIMUM) return null;
  return `${w.cardsCount({ count: total })} · ${minimum === 0 ? w.dkAsPrinted : w.dkCasualSize}`;
}

/** The count line a cover or row shows under a deck: its short line, or its size mark. */
export function deckSizeLine(deck: Pick<DeckContent, "cards">, faces: CountFaces, minimum: number, w: Words = wordsNow()): string | null {
  return deckShortLine(deck, faces, minimum, w) ?? deckSizeMark(deck, faces, minimum, w);
}

/** The count line a cover or row shows: "47 of 50 cards" says what "Needs 3 more cards" says, so a deck that shows the latter shows one of the two. */
export function shortToShow(short: string | null | undefined, status: { ready: boolean; text: string }, w: Words = wordsNow()): string | null {
  const missing = /\d+/.exec(status.text);
  return short && !(!status.ready && missing && status.text === w.dkNeedsMore({ missing: Number(missing[0]) })) ? short : null;
}

/** "2 heroes and 4 cards": what a deck holds, for a sentence. */
export function deckContentsPhrase(deck: Pick<DeckContent, "heroes" | "cards">, w: Words = wordsNow()): string {
  return w.dkContents({ heroes: deck.heroes.length, cards: cardCopies(deck.cards) });
}

/** The heroes' printed threat added up: the starting threat before any campaign penalty (rr.initial-threat-level). */
export function startingThreat(heroes: readonly string[], faces: ReadonlyMap<string, { threat?: number | null }>): number | null {
  if (heroes.length === 0) return null;
  let total = 0;
  for (const code of heroes) {
    const threat = faces.get(code)?.threat;
    if (threat == null) return null;
    total += threat;
  }
  return total;
}

const TYPE_ORDER = ["ally", "attachment", "event", "contract", "player-objective", "player-side-quest", "treasure"];
// The heading of each type's group, by the table's key (a key is written out, never built).
function typeTitle(type: string, w: Words): string {
  switch (type) {
    case "ally":
      return w.dkTypeAllies;
    case "attachment":
      return w.dkTypeAttachments;
    case "event":
      return w.dkTypeEvents;
    case "contract":
      return w.dkTypeContracts;
    case "player-objective":
      return w.dkTypeObjectives;
    case "player-side-quest":
      return w.dkTypeSideQuests;
    case "treasure":
      return w.dkTypeTreasures;
    default:
      return w.dkTypeOther;
  }
}

export type DeckSectionRow<TCard> =
  | { kind: "type"; key: string; type: string; title: string; count: number }
  | { kind: "card"; key: string; card: TCard }
  | { kind: "empty"; key: string; type: string; title: string };

// The groups every deck shows, empty or not: the deck editor's subsections after Heroes.
const ALWAYS_SHOWN = ["ally", "attachment", "event"];

/**
 * The deck's cards under one heading per type (Allies · 18), each group by the name shown. Allies, attachments and events always
 * have a heading, with an empty row when the deck has none; another type shows when the deck holds one. A card the
 * catalog lacks goes last.
 */
export function deckSections<TCard extends { code: string; count: number; name: string; shownName?: string; typeCode: string | null }>(
  cards: readonly TCard[],
  w: Words = wordsNow(),
): DeckSectionRow<TCard>[] {
  const groups = new Map<string, TCard[]>(ALWAYS_SHOWN.map((type) => [type, []]));
  for (const card of cards) {
    const type = card.typeCode ?? "other";
    const group = groups.get(type) ?? [];
    group.push(card);
    groups.set(type, group);
  }
  const rank = (type: string) => {
    const at = TYPE_ORDER.indexOf(type);
    return at < 0 ? TYPE_ORDER.length : at;
  };
  const rows: DeckSectionRow<TCard>[] = [];
  for (const type of [...groups.keys()].sort((left, right) => rank(left) - rank(right) || left.localeCompare(right))) {
    const group = (groups.get(type) ?? []).sort(byShownName);
    const title = typeTitle(type, w);
    rows.push({ kind: "type", key: `type-${type}`, type, title, count: cardCopies(group) });
    if (group.length === 0) rows.push({ kind: "empty", key: `empty-${type}`, type, title });
    for (const card of group) rows.push({ kind: "card", key: card.code, card });
  }
  return rows;
}

function unusedName(base: string, taken: Iterable<string>): string {
  const names = new Set([...taken].map((name) => name.trim().toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  for (let n = 2; ; n += 1) {
    const candidate = `${base} ${n}`;
    if (!names.has(candidate.toLowerCase())) return candidate;
  }
}

/** "New deck", or "New deck 2" when that name is taken. */
export function newDeckName(taken: Iterable<string>, w: Words = wordsNow()): string {
  return unusedName(w.dkNewDeck, taken);
}

/** "Stealth and Steadfastness copy", numbered when that is taken too. */
export function copyDeckName(name: string, taken: Iterable<string>, w: Words = wordsNow()): string {
  return unusedName(w.dkDeckCopy({ name: name.trim() }), taken);
}

/** The name a deck is saved under: what was typed, or a fresh New deck name when the field was left empty. */
export function savedDeckName(typed: string, taken: Iterable<string>, w: Words = wordsNow()): string {
  const name = typed.trim();
  return name.length > 0 ? name : newDeckName(taken, w);
}

/** The deck's cards (heroes included) with a printed line the app does not apply, each title once, in deck order. */
export function notAppliedCards(deck: Pick<DeckContent, "heroes" | "cards">, inactive: ReadonlySet<string>): { code: string; copies: number }[] {
  const out = new Map<string, number>();
  for (const code of deck.heroes) if (inactive.has(code)) out.set(code, (out.get(code) ?? 0) + 1);
  for (const card of deck.cards) if (inactive.has(card.code)) out.set(card.code, (out.get(card.code) ?? 0) + card.count);
  return [...out].map(([code, copies]) => ({ code, copies }));
}

/**
 * "6 cards with text not applied": the copies in the deck (heroes included) with a printed line the app does not apply, for
 * the deck list, the editor and the briefing (docs/brief.md, Three layers). Null when the app applies every card. It is
 * not a readiness rule: such a deck stays ready to play.
 */
export function notAppliedLine(deck: Pick<DeckContent, "heroes" | "cards">, inactive: ReadonlySet<string>, w: Words = wordsNow()): string | null {
  const copies = notAppliedCards(deck, inactive).reduce((sum, card) => sum + card.copies, 0);
  return copies === 0 ? null : w.dkNotAppliedCount({ copies });
}

/** The copies of fan-made cards (heroes included) a deck holds, from the faces' origin. */
export function fanMadeCopies(deck: Pick<DeckContent, "heroes"> & { cards: readonly { code: string; count?: number }[] }, faces: ReadonlyMap<string, Pick<DeckFace, "origin">>): number {
  return deck.heroes.filter((code) => faces.get(code)?.origin != null).length + deck.cards.reduce((sum, card) => sum + (faces.get(card.code)?.origin != null ? (card.count ?? 1) : 0), 0);
}

/** "3 fan-made cards from A Long-extended Party", for a deck that holds some (the publishers, in the order its heroes and cards name them); null when it holds none. */
export function fanMadeLine(deck: Pick<DeckContent, "heroes" | "cards">, faces: ReadonlyMap<string, Pick<DeckFace, "origin">>, w: Words = wordsNow()): string | null {
  const copies = fanMadeCopies(deck, faces);
  if (copies === 0) return null;
  const publishers = [...new Set([...deck.heroes, ...deck.cards.map((card) => card.code)].flatMap((code) => faces.get(code)?.origin ?? []))];
  return w.dkFanMadeFrom({ copies, names: namesWords(publishers.map(publisherName), w.listAnd) });
}

/** The note under a deck in a list: its fan-made cards (where the app offers them, fanMadeShown) and its cards with text not applied, or null. */
export function deckNote(deck: Pick<DeckContent, "heroes" | "cards">, faces: ReadonlyMap<string, Pick<DeckFace, "origin">>, inactive: ReadonlySet<string>, w: Words = wordsNow()): string | null {
  return [fanMadeShown() ? fanMadeLine(deck, faces, w) : null, notAppliedLine(deck, inactive, w)].filter((part) => part != null).join(" · ") || null;
}

/** The editor's cost curve: the copies at each printed cost from 0 to 4, then 5 and over, and the average of the numbered costs. */
export const CURVE_LABELS = ["0", "1", "2", "3", "4", "5+"] as const;

export function costCurve(cards: readonly { code: string; count: number }[], faces: ReadonlyMap<string, Pick<DeckFace, "cost">>): { counts: number[]; average: number | null } {
  const counts = CURVE_LABELS.map(() => 0);
  let copies = 0;
  let total = 0;
  for (const card of cards) {
    const printed = faces.get(card.code)?.cost;
    // A cost printed as X or a dash is not on the curve.
    if (printed == null || !/^\d+$/.test(printed)) continue;
    const cost = Number(printed);
    counts[Math.min(cost, CURVE_LABELS.length - 1)] += card.count;
    copies += card.count;
    total += cost * card.count;
  }
  return { counts, average: copies === 0 ? null : Math.round((total / copies) * 10) / 10 };
}

/** The deck's cards by sphere, in copies, largest first: the editor's sphere bar. Heroes are not counted; they show as icons, and a contract or a player objective is no deck card. */
export function sphereSplit(cards: readonly { code: string; count: number }[], faces: ReadonlyMap<string, Pick<DeckFace, "sphereCode" | "sphereName"> & Partial<Pick<DeckFace, "typeCode">>>): { code: string; name: string; count: number }[] {
  const split = new Map<string, { code: string; name: string; count: number }>();
  for (const card of cards) {
    const face = faces.get(card.code);
    if (!face?.sphereCode || outsideDeckType(face.typeCode)) continue;
    const entry = split.get(face.sphereCode) ?? { code: face.sphereCode, name: face.sphereName ?? face.sphereCode, count: 0 };
    entry.count += card.count;
    split.set(face.sphereCode, entry);
  }
  return [...split.values()].sort((left, right) => right.count - left.count || left.code.localeCompare(right.code));
}
