import { sideRefusedType, traitTokens } from "../../catalog/deck-save";
import { matchCard, matchedByEnglishName, searchIndexOf, searchTerms, spanishRow, type SearchRow, type SpanishSearchRow } from "./card-search";
import { spanishCompare, type SpanishNames, type SpanishWords } from "../../play/cards/spanish/card-names";
import { untagged } from "../groups/motk";
import { sphereLabel, typeLabel } from "../kit/sphere-mark";
import { wordsNow, type Words } from "../../ui/words";
import { inRanges, rangeCount, type PoolStat, type StatRange, type StatRanges } from "./stats";

export type PoolPack = {
  code: string;
  name: string;
  position: number;
  cyclePosition: number;
};

// A switch of the collection (data/collection.json) as the Pack or cycle chooser lists it: its own name, then its packs.
export type PackGroup = {
  id: string;
  label: string;
  packs: PoolPack[];
};

export type PoolCard = {
  code: string;
  name: string;
  typeCode: string;
  sphereCode: string | null;
  packCode: string;
  packCodes: readonly string[];
  traits: string | null;
  cost: string | null;
  threat: number | null;
  // The printed stats the Filter sheet's ranges and the Sort sheet read (pool/stats.ts); a row without one has none of it.
  willpower?: number | null;
  attack?: number | null;
  defense?: number | null;
  health?: number | null;
  isUnique: boolean;
};

/** Which cards the pool lists by origin: the official ones, the fan-made ones or both (docs/brief.md, Fan-made content). */
export type PoolSource = "Official" | "Fan-made" | "Both";

export const POOL_SOURCES: readonly PoolSource[] = ["Official", "Fan-made", "Both"];

export type PoolFilter = {
  // Where the cards come from. The pool opens on Official, so the cards a build lists are the ones it always listed.
  source: PoolSource;
  // The spheres the pool keeps: a card in any one of them stays. Empty is every sphere.
  spheres: readonly string[];
  typeCode: string | null;
  // `packs`: the packs a step of a progression opens at once (`packsPick`); no row of the chooser is one.
  pack: { kind: "set"; id: string } | { kind: "pack"; code: string } | { kind: "packs"; codes: readonly string[] } | null;
  trait: string | null;
  // A range for each printed stat the sheet narrows (Cost, Threat, Willpower, Attack, Defense, Hit points).
  stats: StatRanges;
  unique: boolean;
  activeText: boolean;
  // "My collection": only the cards the player owns. On whenever the pool opens; it hides nothing while everything is owned.
  owned: boolean;
};

/** The Messenger of the King heroes' type chip: not a printed type, so its code cannot meet one. Shown while browsing only. */
export const MOTK_TYPE = "motk-heroes";

/** The heroes are filtered as the pool is, but the chip is their type, and nothing about them is owned or not applied: they are never played. */
export function motkFilter(filter: PoolFilter): PoolFilter {
  return { ...filter, typeCode: null, activeText: false, owned: false };
}

export const emptyPoolFilter: PoolFilter = {
  source: "Official",
  spheres: [],
  typeCode: null,
  pack: null,
  trait: null,
  stats: {},
  unique: false,
  activeText: false,
  owned: true,
};

/**
 * What a request from outside the pool (the deck editor's Add) leaves: the type it names (null is All), no search text, and the
 * "Applied only" switch off, so nothing hides the cards it asked to see. The sheet's other fields stay as the builder set them.
 */
export function applyTypeRequest(filter: PoolFilter, type: string | null): { filter: PoolFilter; search: string } {
  return { filter: { ...filter, typeCode: type, activeText: false }, search: "" };
}

/** The sentence a screen reader hears when a request changes the type: "Showing heroes", or "Showing all cards". */
export function typeRequestWords(types: readonly { code: string; name: string }[], type: string | null): string {
  if (type == null) return "Showing all cards";
  const name = types.find((entry) => entry.code === type)?.name ?? type;
  return `Showing ${name.toLowerCase()} cards`;
}

/** The chooser's groups: each collection switch with the catalog packs it holds, in the collection's order. */
export function packGroups(sets: readonly { id: string; title: string; packs: readonly string[] }[], packs: readonly PoolPack[], fanMade: readonly PoolPack[] = []): PackGroup[] {
  const byCode = new Map(packs.map((pack) => [pack.code, pack]));
  const official = sets.map((set) => ({ id: set.id, label: set.title, packs: set.packs.flatMap((code) => byCode.get(code) ?? []) }));
  // A fan-made set is a pack of its own (after the official sets), so the chooser lists it by its name.
  return [...official, ...fanMade.map((pack) => ({ id: `fan-made-${pack.code}`, label: pack.name, packs: [pack] }))];
}

/** The packs a step of a progression opens as a route parameter (`pack` of /pool, `add` of the deck editor), and the Pack filter it asks for. */
export const packsParam = (codes: readonly string[]): string => codes.join(",");
export function packsPick(param: string): PoolFilter["pack"] {
  const codes = param.split(",").filter((code) => code !== "");
  const [first] = codes;
  if (first === undefined) return null;
  return codes.length === 1 ? { kind: "pack", code: first } : { kind: "packs", codes };
}

/** The packs a pick keeps. */
function pickedPacks(pick: NonNullable<PoolFilter["pack"]>, groups: readonly PackGroup[]): readonly string[] {
  if (pick.kind === "pack") return [pick.code];
  if (pick.kind === "packs") return pick.codes;
  return groups.find((group) => group.id === pick.id)?.packs.map((pack) => pack.code) ?? [];
}

function matchesPack(card: PoolCard, filter: PoolFilter, groups: readonly PackGroup[]): boolean {
  if (!filter.pack) return true;
  return pickedPacks(filter.pack, groups).some((code) => card.packCode === code || card.packCodes.includes(code));
}

/** The codes of a pile's heroes and cards, for the pool's "In deck" switch. */
export function heldCodes(picks: { heroes: readonly string[]; cards: readonly { code: string }[] }): Set<string> {
  return new Set([...picks.heroes, ...picks.cards.map((card) => card.code)]);
}

/** The cards the search and filter keep. With search text they come best match first, ties in the order given (sortPool). */
export function filterPool<T extends PoolCard & SearchRow>(
  cards: readonly T[],
  search: string,
  filter: PoolFilter,
  groups: readonly PackGroup[],
  // Codes whose unique text is inactive (textInactive in src/catalog/active-text.ts).
  inactiveCodes: ReadonlySet<string>,
  // Codes of the cards outside the player's collection (unownedCodes in src/catalog/collection.ts); empty while everything is owned.
  unowned: ReadonlySet<string>,
  // While adding with "In deck" on: the codes of the pile the steppers change. Only those cards stay, owned or not, so a deck
  // imported with cards outside the collection still lists them.
  held: ReadonlySet<string> | null = null,
  // While the card text is Spanish: the reader of the cards' Spanish words, which the search looks through as well. Read only while searching.
  spanish: (() => ReadonlyMap<string, SpanishSearchRow>) | null = null,
): T[] {
  const terms = searchTerms(search);
  const searching = terms.length > 0;
  const words = searching ? spanish?.() : undefined;
  const kept: { card: T; score: number; at: number }[] = [];
  for (const [at, card] of cards.entries()) {
    let score = 0;
    if (searching) {
      const found = matchCard(searchIndexOf(card, spanishRow(words, card.code)), terms);
      if (found == null) continue;
      score = found;
    }
    if (filter.spheres.length > 0 && !(card.sphereCode != null && filter.spheres.includes(card.sphereCode))) continue;
    if (filter.typeCode && card.typeCode !== filter.typeCode) continue;
    if (!matchesPack(card, filter, groups)) continue;
    if (filter.trait && !traitTokens(card.traits).includes(filter.trait)) continue;
    if (!inRanges(card, filter.stats)) continue;
    if (filter.unique && !card.isUnique) continue;
    if (filter.activeText && inactiveCodes.has(card.code)) continue;
    if (held && !held.has(card.code)) continue;
    if (filter.owned && !held && unowned.has(card.code)) continue;
    kept.push({ card, score, at });
  }
  if (searching) kept.sort((left, right) => left.score - right.score || left.at - right.at);
  return kept.map((entry) => entry.card);
}

/** The codes of the cards the query finds by their English name while the card text is Spanish (their rows say it). */
export function englishNameCodes<T extends SearchRow & { code: string }>(cards: readonly T[], query: string, spanish: (() => SpanishWords) | null): ReadonlySet<string> {
  const terms = searchTerms(query);
  const words = terms.length > 0 ? spanish?.() : undefined;
  if (!words) return new Set();
  return new Set(cards.filter((card) => matchedByEnglishName(searchIndexOf(card, spanishRow(words, card.code)), terms)).map((card) => card.code));
}

/**
 * The pool in name order, a printing's leading tag ignored (the untagged printing first), then by code. Each key is worked out once. With `names` (the card text is
 * Spanish) the order is that of the names shown, by the Spanish alphabet.
 */
export function sortPool<T extends { code: string; name: string }>(cards: readonly T[], names: SpanishNames | null = null): T[] {
  const keyed = cards.map((card) => {
    const name = names?.get(card.code) ?? card.name;
    const key = untagged(name);
    return { card, key, tagged: key === name ? 0 : 1 };
  });
  const compare = names ? spanishCompare : (left: string, right: string) => left.localeCompare(right);
  keyed.sort((left, right) => compare(left.key, right.key) || left.tagged - right.tagged || left.card.code.localeCompare(right.card.code));
  return keyed.map((entry) => entry.card);
}

const ordered = new WeakMap<object, WeakMap<SpanishNames, readonly unknown[]>>();

/** Rows held in English name order, in the order of the names shown: the same array with English names, else sorted once for each. */
export function inShownOrder<T extends { code: string; name: string }>(rows: readonly T[], names: SpanishNames | null): readonly T[] {
  if (!names) return rows;
  let byNames = ordered.get(rows);
  if (!byNames) ordered.set(rows, (byNames = new WeakMap()));
  let found = byNames.get(names) as readonly T[] | undefined;
  if (!found) byNames.set(names, (found = sortPool(rows, names)));
  return found;
}

const NO_COST = "—";

/** The number printed in the row: cost, or threat when the card has no cost. */
export function shownCost(card: { cost: string | null; threat: number | null }): string {
  if (card.cost && card.cost.length > 0) return card.cost;
  if (card.threat == null) return NO_COST;
  return String(card.threat);
}

export function poolDetail(card: {
  typeName: string;
  typeCode?: string;
  sphereName: string | null;
  cost: string | null;
  threat: number | null;
}, w: Words = wordsNow()): string {
  const type = card.typeCode != null ? typeLabel(card.typeCode, card.typeName, w) : card.typeName;
  const sphere = sphereLabel(card.sphereName, w);
  const cost = shownCost(card);
  return cost === NO_COST ? `${type} · ${sphere}` : `${type} · ${sphere} · ${cost}`;
}

export type PackChooserRow = {
  key: string;
  label: string;
  detail: string;
  pack: PoolFilter["pack"];
};

/**
 * The Pack or cycle rows: each collection switch, then its packs when it holds more than one (a switch of one pack is that pack's row).
 * With `notOwned` (My collection on), only the packs the player owns, and no switch they own none of.
 */
export function packChooserRows(groups: readonly PackGroup[], notOwned: ReadonlySet<string> | null, w: Words = wordsNow()): PackChooserRow[] {
  const rows: PackChooserRow[] = [{ key: "any", label: w.dlAny, detail: "", pack: null }];
  for (const group of groups) {
    const packs = notOwned ? group.packs.filter((pack) => !notOwned.has(pack.code)) : group.packs;
    if (packs.length === 0) continue;
    if (group.packs.length > 1) {
      rows.push({ key: `set-${group.id}`, label: group.label, detail: w.plCycle, pack: { kind: "set", id: group.id } });
    }
    for (const pack of packs) {
      rows.push({ key: `pack-${pack.code}`, label: pack.name, detail: w.plPack, pack: { kind: "pack", code: pack.code } });
    }
  }
  return rows;
}

/** The chooser's word for the pick: the switch's name or the pack's, or Any. */
export function packDetail(filter: PoolFilter, groups: readonly PackGroup[], w: Words = wordsNow()): string {
  const selected = filter.pack;
  if (!selected) return w.dlAny;
  if (selected.kind === "set") return groups.find((group) => group.id === selected.id)?.label ?? w.plCycle;
  // A whole cycle reads by its switch's name; packs no one switch holds (a fan-made cycle) read as "Cycle".
  if (selected.kind === "packs") return groups.find((group) => selected.codes.every((code) => group.packs.some((pack) => pack.code === code)))?.label ?? w.plCycle;
  for (const group of groups) {
    const pack = group.packs.find((candidate) => candidate.code === selected.code);
    if (pack) return pack.name;
  }
  return selected.code;
}

/** The count over the pool: "642 cards in your collection", "1,048 cards · 406 you don't own", or "852 cards" while all are owned. */
export function poolCountLine(shown: number, owned: boolean, collectionSet: boolean, unownedShown: number, w: Words = wordsNow()): string {
  const cards = w.coCards({ formatted: shown.toLocaleString(w.coLocale), count: shown });
  if (!collectionSet) return cards;
  if (owned) return w.plInCollection({ cards });
  return unownedShown > 0 ? w.plNotOwnedCount({ cards, count: unownedShown.toLocaleString(w.coLocale) }) : cards;
}

export type TraitChooserRow = {
  key: string;
  label: string;
  detail: string;
};

export function traitChooserRows(traits: readonly string[], w: Words = wordsNow()): TraitChooserRow[] {
  return [
    { key: "any", label: w.dlAny, detail: "" },
    ...traits.map((trait) => ({ key: trait, label: trait, detail: "" })),
  ];
}

export function filterSheetAnimation(reduceMotion: boolean): "none" | "fade" {
  return reduceMotion ? "none" : "fade";
}

/** The spheres with one sphere turned on or off (the sphere toggles and the sheet's sphere chips): the others stay as they are. */
export function toggleSphere(spheres: readonly string[], sphere: string): string[] {
  return spheres.includes(sphere) ? spheres.filter((code) => code !== sphere) : [...spheres, sphere];
}

/** The filter with one stat's range replaced (the sheet's stat chooser). */
export function withStatRange(filter: PoolFilter, stat: PoolStat, range: StatRange): PoolFilter {
  return { ...filter, stats: { ...filter.stats, [stat]: range } };
}

/**
 * The source the pool opens on, in the Cards tab and the deck builder alike: Official until a fan-made set is on in the Collection, then Both, so the player sees that fan-made cards
 * exist. The deck builder lists only the cards of a set that is on.
 */
export function startSource(fanMadeOn: boolean): PoolSource {
  return fanMadeOn ? "Both" : "Official";
}

/**
 * The rows a source lets in, in name order: the official ones, the fan-made ones (none when no fan-made card is on offer, so Fan-made never lists official cards), or both merged
 * (sortPool). The same array when the official side is asked for, or Both with no fan-made card.
 */
export function sourceRows<T extends { code: string; name: string }>(source: PoolSource, official: readonly T[], fanMade: readonly T[], names: SpanishNames | null = null): readonly T[] {
  if (source === "Fan-made") return inShownOrder(fanMade, names);
  if (source === "Official" || fanMade.length === 0) return inShownOrder(official, names);
  return sortPool([...official, ...fanMade], names);
}

/** Whether the pool lists nothing because its Source is Fan-made and no fan-made set is on while adding to a deck. */
export function noSetOn(adding: boolean, source: PoolSource, sourced: boolean, fanOn: ReadonlySet<string>): boolean {
  return adding && sourced && source === "Fan-made" && fanOn.size === 0;
}

/** The Filter button's count: the sheet's fields that narrow. With the Messenger of the King heroes picked the sheet hides the Source, so a source the player picked before is not counted. */
export function filterBadge(filter: PoolFilter, start: PoolSource, heroes: boolean, typeInSheet = false): number {
  const type = typeInSheet && filter.typeCode != null ? 1 : 0;
  return (heroes ? activeFilterCount({ ...motkFilter(filter), source: start }, start) : activeFilterCount(filter, start)) + type;
}

/** How many fields the filter sheet sets, for the Filter button ("Filter · 2"), each stat range one and the spheres one however many are on. The type is the chip row's, in plain sight; where the sheet holds it (a short window, `filterBadge` with `typeInSheet`) the badge counts it too. `start` is the source the pool opens on, which counts for none. */
export function activeFilterCount(filter: PoolFilter, start: PoolSource = "Official"): number {
  let count = 0;
  if (filter.source !== start) count += 1;
  if (filter.spheres.length > 0) count += 1;
  if (filter.pack) count += 1;
  if (filter.trait) count += 1;
  count += rangeCount(filter.stats);
  if (filter.unique) count += 1;
  if (filter.activeText) count += 1;
  return count;
}

// "Player Objective" as "Player objective": the chips read as sentences.
function sentenceCase(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

/** The pool's card types in the game's order: the type chips over the list (the sheet leaves the type to them). */
export function typeChoices(rows: readonly { typeCode: string; typeName: string }[]): { code: string; name: string }[] {
  const order = ["hero", "ally", "attachment", "event", "contract", "player-objective", "player-side-quest"];
  const byCode = new Map<string, string>();
  for (const row of rows) {
    if (!byCode.has(row.typeCode)) byCode.set(row.typeCode, sentenceCase(row.typeName));
  }
  const known = order.filter((code) => byCode.has(code)).map((code) => ({ code, name: byCode.get(code) ?? code }));
  const rest = [...byCode.entries()]
    .filter(([code]) => !order.includes(code))
    .map(([code, name]) => ({ code, name }));
  return [...known, ...rest];
}

/** The words on a pool row while cards go to the side deck: a hero, contract or player objective never goes there. Null otherwise. */
export function sideRefusedNote(side: boolean, typeCode: string, w: Words = wordsNow()): string | null {
  return side && sideRefusedType(typeCode) ? w.plNotSideCard : null;
}
