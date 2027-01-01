// The Source of the card pool (docs/brief.md, Fan-made content; docs/design-system.md, Fan-made content): which fan-made cards the pool holds, the source it opens on, the rows a
// source lets in, the cards marked "Set off" and the packs the Pack chooser lists. Used by the Cards tab and the deck builder alike (card-pool.tsx).
import { useMemo } from "react";

import { printedIn, unownedFanMade } from "../../catalog/collection";
import { setName } from "../data/fan-made";
import { useSpanishNames } from "../../play/cards/spanish/card-names";
import { useFanMadePacksOn } from "../collection/store";
import { collectionSets } from "../collection/sets";
import type { PoolData, PoolEntry } from "./cache";
import { fanMadeOffered } from "./offered";
import { inShownOrder, packGroups, sourceRows, startSource, type PackGroup, type PoolPack, type PoolSource } from "./filter";

/** What the pool knows of the fan-made side before the filter is read: whether it is offered, the set switches, the cards on offer and the source the pool opens on. */
export type PoolSources = {
  sourced: boolean;
  fanOn: ReadonlySet<string>;
  /** The fan-made rows on offer: all of them while browsing, only the cards of a set that is on while adding to a deck. */
  fanRows: readonly PoolEntry[];
  start: PoolSource;
};

/** `collection`: the id of the collection whose fan-made sets are on (the open deck's while adding), or null for the active one. */
export function usePoolSources(pool: PoolData, adding: boolean, collection: string | null): PoolSources {
  const fanOnList = useFanMadePacksOn(collection);
  const fanOn = useMemo(() => new Set(fanOnList), [fanOnList]);
  const sourced = fanMadeOffered(pool);
  const fanRows = useMemo(() => (adding ? pool.fanMade.rows.filter((row) => printedIn(row).some((code) => fanOn.has(code))) : pool.fanMade.rows), [adding, pool, fanOn]);
  return { sourced, fanOn, fanRows, start: sourced ? startSource(fanOn.size > 0) : "Official" };
}

/** The rows the picked source lets in, in the order of the names shown, the codes marked as outside the collection (the official ones in `unowned`, the fan-made ones whose set is off) and the Pack chooser's groups. */
export function useSourcedPool(pool: PoolData, sources: PoolSources, source: PoolSource, packRows: readonly PoolPack[], unowned: ReadonlySet<string>) {
  const { sourced, fanOn, fanRows } = sources;
  const official = pool.rows;
  const names = useSpanishNames();
  const rows = useMemo(() => sourceRows(sourced ? source : "Official", official, fanRows, names), [sourced, source, official, fanRows, names]);
  // The Messenger of the King heroes in the same order.
  const motk = useMemo(() => inShownOrder(pool.motk, names), [pool, names]);
  // The cards a fan-made set that is off leaves out are marked as outside the collection as the official ones are; only the official ones are hidden by My collection (the Source filter
  // is how a player browses fan-made cards).
  const marked = useMemo(() => (rows === inShownOrder(official, names) ? unowned : new Set([...unowned, ...unownedFanMade(rows.filter((row) => row.origin != null), fanOn)])), [rows, official, names, unowned, fanOn]);
  const groups = useMemo<PackGroup[]>(
    () => packGroups(collectionSets(), packRows, source === "Official" || !sourced ? [] : pool.fanMade.packs.map((pack) => ({ ...pack, name: setName(pack.name) }))),
    [packRows, source, sourced, pool],
  );
  return { rows, marked, groups, motk };
}
