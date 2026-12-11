// The deck-legal player pool read from catalog.db once per database handle: the rows sorted by name, the same rows by code, the
// packs, and the codes with a printed line the app does not apply. The Cards tab, the pool the deck editor opens, its cards pane
// and the import screen all read this, so none of them queries and sorts about 850 cards on mount. The catalog is read-only while
// the app runs (a new one replaces the file and restarts), so an entry never goes stale; a WeakMap frees it with the handle.
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { deckPacks } from "../../catalog/collection";
import { fanMadeShown } from "../data/fan-made";
import { campaigns, cards, packs } from "../../catalog/schema";
import { notAppliedCodes } from "../../play/cards/not-applied";
import { allyNote, MOTK_PACK, motkAllyCode } from "../groups/motk";

import { sortPool } from "./filter";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const columns = {
  code: cards.code,
  name: cards.name,
  typeCode: cards.typeCode,
  typeName: cards.typeName,
  sphereCode: cards.sphereCode,
  sphereName: cards.sphereName,
  packCode: cards.packCode,
  packCodes: cards.packCodes,
  traits: cards.traits,
  cost: cards.cost,
  threat: cards.threat,
  // The printed stats the Filter sheet's ranges and the Sort sheet read (pool/stats.ts).
  willpower: cards.willpower,
  attack: cards.attack,
  defense: cards.defense,
  health: cards.health,
  isUnique: cards.isUnique,
  deckLimit: cards.deckLimit,
  deckLegal: cards.deckLegal,
  imagesrc: cards.imagesrc,
  // The fan-made publisher's id and the version of its set; null on an official card (src/catalog/origin.ts).
  origin: cards.origin,
  originVersion: cards.originVersion,
  // The text the app checks and the import reads: the errata when there is one, as on the card screen and in the deck store.
  text: cards.text,
  errata: cards.errata,
};

const packColumns = { code: packs.code, name: packs.name, position: packs.position, cyclePosition: packs.cyclePosition };

// The pool is the official cards (`rows`, the base of every screen) and, apart from them, the fan-made ones (`fanMade`): a screen takes a fan-made card only while its Source asks for it
// and, to add it to a deck, its set is on in the Collection (docs/brief.md, Fan-made content).

function selectPool<TRun>(catalog: Db<TRun>) {
  return catalog.select(columns).from(cards).where(and(eq(cards.deckLegal, true), isNull(cards.origin))).all();
}

function selectFanMade<TRun>(catalog: Db<TRun>) {
  return catalog.select(columns).from(cards).where(and(eq(cards.deckLegal, true), isNotNull(cards.origin))).all();
}

// The Messenger of the King's heroes: browse only, so never in the deck-legal rows; the Cards tab shows them under their own type chip.
function selectMotk<TRun>(catalog: Db<TRun>) {
  return catalog.select(columns).from(cards).where(and(eq(cards.packCode, MOTK_PACK), isNull(cards.origin))).all();
}

export type PoolEntry = ReturnType<typeof selectPool>[number];

export type PoolPackRow = { code: string; name: string; position: number; cyclePosition: number };

/** The deck-legal cards of the fan-made sets, apart from the official pool. */
export type FanMadePool = {
  /** In name order (sortPool). */
  rows: readonly PoolEntry[];
  byCode: ReadonlyMap<string, PoolEntry>;
  /** The packs that hold one of the rows, with their publisher's id and the name of the box they belong to (null for a pack with no box), in cycle order. */
  packs: readonly (PoolPackRow & { publisher: string; box: string | null })[];
};

export type PoolData = {
  /** In name order (sortPool). */
  rows: readonly PoolEntry[];
  byCode: ReadonlyMap<string, PoolEntry>;
  /** `byCode` and the fan-made cards: what a deck is read from, since a deck may hold a card of a fan-made set. */
  everyByCode: ReadonlyMap<string, PoolEntry>;
  /** The packs that hold one of the rows (deckPacks), in cycle order. */
  packs: readonly PoolPackRow[];
  /** The codes with a printed line the app does not apply. */
  notApplied: ReadonlySet<string>;
  /** The Messenger of the King's heroes, in name order: browse only, never added to a deck. */
  motk: readonly PoolEntry[];
  /** Each hero's strip: the pack the ally it stands for is printed in ("The Hunt for Gollum"), which tells two heroes of one name apart. */
  motkNotes: ReadonlyMap<string, string>;
  fanMade: FanMadePool;
};

const pools = new WeakMap<object, PoolData>();

function fanMadePacks<TRun>(catalog: Db<TRun>, held: ReadonlySet<string>): FanMadePool["packs"] {
  // The box of a pack is the campaign its cards are tagged with (PACK_CAMPAIGN): none for a pack of player cards only.
  const boxes = new Map(
    catalog
      .selectDistinct({ pack: cards.packCode, box: campaigns.name })
      .from(cards)
      .innerJoin(campaigns, eq(cards.campaignId, campaigns.id))
      .where(isNotNull(cards.origin))
      .orderBy(cards.packCode, campaigns.name)
      .all()
      .map((row) => [row.pack, row.box] as const),
  );
  return catalog
    .select({ ...packColumns, publisher: packs.origin })
    .from(packs)
    .where(isNotNull(packs.origin))
    .orderBy(packs.cyclePosition, packs.position)
    .all()
    .flatMap((pack) => (held.has(pack.code) && pack.publisher !== null ? [{ ...pack, publisher: pack.publisher, box: boxes.get(pack.code) ?? null }] : []));
}

export function readPool<TRun>(catalog: Db<TRun>): PoolData {
  const rows = sortPool(selectPool(catalog));
  const held = deckPacks(rows);
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const motk = sortPool(selectMotk(catalog));
  // An ally is deck-legal, so its pack is read from the pool's own rows.
  const packNames = new Map(catalog.select({ code: packs.code, name: packs.name }).from(packs).where(isNull(packs.origin)).all().map((pack) => [pack.code, pack.name]));
  const motkNotes = new Map(
    motk.map((hero) => {
      const ally = byCode.get(motkAllyCode(hero.code) ?? "");
      return [hero.code, allyNote(ally ? packNames.get(ally.packCode) : undefined)] as const;
    }),
  );
  // The phone and the desktop app read no fan-made row (fanMadeShown).
  const fanRows = fanMadeShown() ? sortPool(selectFanMade(catalog)) : [];
  const fanHeld = deckPacks(fanRows);
  return {
    rows,
    byCode,
    everyByCode: fanRows.length === 0 ? byCode : new Map([...byCode, ...fanRows.map((row) => [row.code, row] as const)]),
    fanMade: {
      rows: fanRows,
      byCode: new Map(fanRows.map((row) => [row.code, row])),
      packs: fanRows.length === 0 ? [] : fanMadePacks(catalog, fanHeld),
    },
    packs: catalog
      .select(packColumns)
      .from(packs)
      .where(isNull(packs.origin))
      .orderBy(packs.cyclePosition, packs.position)
      .all()
      .filter((pack) => held.has(pack.code)),
    notApplied: notAppliedCodes(rows.map((row) => [row.code, row.errata ?? row.text] as const)),
    motk,
    motkNotes,
  };
}

/** The pool of this catalog, read on the first call. */
export function poolOf<TRun>(catalog: Db<TRun>): PoolData {
  let found = pools.get(catalog);
  if (!found) {
    found = readPool(catalog);
    pools.set(catalog, found);
  }
  return found;
}

/** The publisher's id of each fan-made pack the catalog holds, by pack code: what the Collection reads to say which publishers have a set on. Empty for a catalog with no fan-made pack. */
export function fanMadePackPublishers<TRun>(catalog: Db<TRun>): ReadonlyMap<string, string> {
  if (!fanMadeShown()) return new Map();
  const rows = catalog.select({ code: packs.code, origin: packs.origin }).from(packs).where(isNotNull(packs.origin)).all();
  return new Map(rows.flatMap((row) => (row.origin === null ? [] : [[row.code, row.origin] as const])));
}
