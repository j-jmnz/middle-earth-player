import type { Effect } from "./boundary.ts";

// The indexes of an effect list: its records by card code and by id, and the card codes whose records answer a question (a verb, a piece of
// vocabulary). A list is never changed after it is built (docs/architecture.md, State), so each index is built once for the list. src/catalog is the
// one place both the engine (src/rules) and the catalog readers (scenario-data.ts) may import, so they share ONE by-code index.
//
// A test builds a list from another one (the shared list less one line's records, plus a stand-in): `derivedEffects` makes it and records its base,
// the records it dropped and the ones it added. Every index of such a list is the base's entry with only the card codes that changed built again, so
// a table of a spec row does not scan the whole list again. A list with no recorded base is indexed by one full scan, as before; the two give the same
// index (test/harness/effect-index.test.ts compares them).

type Link = {
  base: readonly Effect[];
  removed: ReadonlySet<Effect>;
  added: readonly Effect[];
  // The codes of the removed and the added records: the only codes whose records differ from the base's.
  codes: ReadonlySet<string>;
};

const LINKS = new WeakMap<readonly Effect[], Link>();

/**
 * The base's records that `keep` accepts, in the base's order, then `added`. A new list; the base is never changed. Its indexes copy the base's and
 * build again only the codes of the dropped and added records. `keep` must read the record only (no state), as `withoutLine` does.
 */
export function derivedEffects(base: readonly Effect[], keep: (effect: Effect) => boolean, added: readonly Effect[] = []): readonly Effect[] {
  const kept: Effect[] = [];
  const removed = new Set<Effect>();
  for (const effect of base) {
    if (keep(effect)) kept.push(effect);
    else removed.add(effect);
  }
  const list = [...kept, ...added];
  const codes = new Set<string>();
  for (const effect of removed) codes.add(effect.cardCode);
  for (const effect of added) codes.add(effect.cardCode);
  LINKS.set(list, { base, removed, added, codes });
  return list;
}

const BY_CODE = new WeakMap<readonly Effect[], ReadonlyMap<string, readonly Effect[]>>();

/** The list's records by card code, each card's in list order. */
export function effectsByCode(effects: readonly Effect[]): ReadonlyMap<string, readonly Effect[]> {
  const known = BY_CODE.get(effects);
  if (known) return known;
  const link = LINKS.get(effects);
  const built = new Map<string, readonly Effect[]>();
  if (link) {
    for (const [code, records] of effectsByCode(link.base)) built.set(code, records);
    for (const code of link.codes) {
      const records = [...(built.get(code) ?? []).filter((effect) => !link.removed.has(effect)), ...link.added.filter((effect) => effect.cardCode === code)];
      if (records.length > 0) built.set(code, records);
      else built.delete(code);
    }
  } else {
    const lists = new Map<string, Effect[]>();
    for (const effect of effects) {
      const own = lists.get(effect.cardCode);
      if (own) own.push(effect);
      else lists.set(effect.cardCode, [effect]);
    }
    for (const [code, records] of lists) built.set(code, records);
  }
  BY_CODE.set(effects, built);
  return built;
}

// The records of a card the list has none for: one list, so a caller that keys a cache by a records list sees one key, not a new array each time.
const NO_RECORDS: readonly Effect[] = [];

/** The code suffix of the Villain side of Gandalf (506087): the card a hero-side Gandalf becomes when he is flipped (rules/core/derived-card.ts). */
export const VILLAIN_SUFFIX = "~villain";

/** The code suffix of the side B card of a two-sided encounter card (rules/families/fellsummer/side-b.ts). */
export const SIDE_B_SUFFIX = "~back";

/** The code whose records a card holds: Gandalf's Villain side (code `506087~villain`, core/derived-card.ts) and a side B card (`308020~back`) hold the records of their card, whose side B lines are the ones that show. */
export function recordCode(code: string): string {
  if (code.endsWith(SIDE_B_SUFFIX)) return code.slice(0, -SIDE_B_SUFFIX.length);
  return code.endsWith(VILLAIN_SUFFIX) ? code.slice(0, -VILLAIN_SUFFIX.length) : code;
}

/** A card's records in list order, found by card code, not by a scan of the list. */
export function recordsOf(effects: readonly Effect[], code: string): readonly Effect[] {
  // Shared engine: see recordCode.
  return effectsByCode(effects).get(recordCode(code)) ?? NO_RECORDS;
}

// The records by id, with whether every id is held by one record: the first record of an id wins (as `find` did), and a list with a repeated id is
// indexed again in full when it is derived.
type ById = { map: ReadonlyMap<string, Effect>; unique: boolean };
const BY_ID = new WeakMap<readonly Effect[], ById>();

function byIdScan(effects: readonly Effect[]): ById {
  const map = new Map<string, Effect>();
  let unique = true;
  for (const effect of effects) {
    if (map.has(effect.id)) unique = false;
    else map.set(effect.id, effect);
  }
  return { map, unique };
}

function byIdOf(effects: readonly Effect[]): ById {
  const known = BY_ID.get(effects);
  if (known) return known;
  const link = LINKS.get(effects);
  let built: ById | undefined;
  if (link) {
    const base = byIdOf(link.base);
    if (base.unique) {
      const map = new Map(base.map);
      for (const effect of link.removed) map.delete(effect.id);
      const clash = link.added.some((effect, at) => map.has(effect.id) || link.added.findIndex((other) => other.id === effect.id) !== at);
      if (!clash) {
        for (const effect of link.added) map.set(effect.id, effect);
        built = { map, unique: true };
      }
    }
  }
  built ??= byIdScan(effects);
  BY_ID.set(effects, built);
  return built;
}

/** The first record of this id in the list. */
export function effectWithId(effects: readonly Effect[], id: string): Effect | undefined {
  return byIdOf(effects).map.get(id);
}

const CODES = new WeakMap<readonly Effect[], Map<string, ReadonlySet<string>>>();

/**
 * The codes of the cards that have a record `matches` accepts. `key` names the question and is the engine's own literal: it must name one `matches`
 * for every list. Kept for the list, and for a derived list built from its base's set by testing only the changed codes' records.
 */
export function codesWhere(effects: readonly Effect[], key: string, matches: (effect: Effect) => boolean): ReadonlySet<string> {
  let byKey = CODES.get(effects);
  if (!byKey) {
    byKey = new Map();
    CODES.set(effects, byKey);
  }
  const known = byKey.get(key);
  if (known) return known;
  const link = LINKS.get(effects);
  let codes: Set<string>;
  if (link) {
    codes = new Set(codesWhere(link.base, key, matches));
    const own = effectsByCode(effects);
    for (const code of link.codes) {
      codes.delete(code);
      if ((own.get(code) ?? []).some(matches)) codes.add(code);
    }
  } else {
    codes = new Set(effects.filter(matches).map((effect) => effect.cardCode));
  }
  byKey.set(key, codes);
  return codes;
}
