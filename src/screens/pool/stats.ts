// The pool's stat ranges and sort (docs/design-system.md, Card pool): the Filter sheet narrows each printed stat to a range, and
// the Sort sheet orders the kept cards by name or by one stat. A card without the stat (an event has no Willpower, a card whose
// cost is X has no number) is outside any range set on it, and sorts after every card that has it, whichever way the order runs.
import type { IconName } from "../../ui/icon-map";
import { wordsNow, type Words } from "../../ui/words";

export type PoolStat = "cost" | "threat" | "willpower" | "attack" | "defense" | "health";

/** The stats in the Filter sheet's and the Sort sheet's order, with the game icon printed for each (Hit points has none). */
export const POOL_STATS: readonly { key: PoolStat; label: string; icon: IconName | null }[] = [
  { key: "cost", label: "Cost", icon: "cost" },
  { key: "threat", label: "Threat", icon: "threat" },
  { key: "willpower", label: "Willpower", icon: "willpower" },
  { key: "attack", label: "Attack", icon: "attack" },
  { key: "defense", label: "Defense", icon: "defense" },
  { key: "health", label: "Hit points", icon: null },
];

/** The stat's name as the screens write it in the table's language (the sheets' rows, a sorted card's line); `label` above is the English one the spoken labels still use. */
export function statLabel(key: PoolSortKey, w: Words): string {
  switch (key) {
    case "name":
      return w.plSortName;
    case "cost":
      return w.plStatCost;
    case "threat":
      return w.plStatThreat;
    case "willpower":
      return w.plStatWillpower;
    case "attack":
      return w.plStatAttack;
    case "defense":
      return w.plStatDefense;
    case "health":
      return w.plStatHitPoints;
  }
}

/** The stat's entry: its label and icon. */
export function poolStat(key: PoolStat): (typeof POOL_STATS)[number] {
  return POOL_STATS.find((entry) => entry.key === key) ?? POOL_STATS[0];
}

/** The stats a pool row carries; a row without one (a test row) has none of it. */
export type StatCard = {
  cost: string | null;
  threat: number | null;
  willpower?: number | null;
  attack?: number | null;
  defense?: number | null;
  health?: number | null;
};

/** At least `min` and at most `max`; null is no bound. */
export type StatRange = { min: number | null; max: number | null };

export type StatRanges = Partial<Record<PoolStat, StatRange>>;

/** The card's printed number for the stat: a cost of X or "-" is none, and so is a stat the card type does not print. */
export function statOf(card: StatCard, stat: PoolStat): number | null {
  if (stat === "cost") return card.cost != null && /^\d+$/.test(card.cost) ? Number(card.cost) : null;
  return card[stat] ?? null;
}

function bounded(range: StatRange | undefined): range is StatRange {
  return range != null && (range.min != null || range.max != null);
}

/** Whether the card's stats fall in every range set. */
export function inRanges(card: StatCard, ranges: StatRanges): boolean {
  for (const { key } of POOL_STATS) {
    const range = ranges[key];
    if (!bounded(range)) continue;
    const value = statOf(card, key);
    if (value == null) return false;
    if (range.min != null && value < range.min) return false;
    if (range.max != null && value > range.max) return false;
  }
  return true;
}

/** How many stats have a range: each counts once on the Filter button. */
export function rangeCount(ranges: StatRanges): number {
  return POOL_STATS.filter(({ key }) => bounded(ranges[key])).length;
}

/** A range in words, as the sheet's row shows it: "Any", "2", "2 to 4", "2 or more", "2 or less". */
export function rangeWords(range: StatRange | undefined, w: Words = wordsNow()): string {
  if (!bounded(range)) return w.dlAny;
  const { min, max } = range;
  if (min != null && max != null) return min === max ? String(min) : w.plRangeTo(min, max);
  if (min != null) return w.plRangeMore(min);
  return w.plRangeLess(max ?? 0);
}

/** Picks a bound: a pick that would cross the other bound moves that bound with it, so the range is never empty. */
export function pickBound(range: StatRange | undefined, bound: "min" | "max", value: number | null): StatRange {
  const next = { min: range?.min ?? null, max: range?.max ?? null, [bound]: value };
  if (value != null && next.min != null && next.max != null && next.min > next.max) {
    if (bound === "min") next.max = value;
    else next.min = value;
  }
  return next;
}

/** The values the pool prints for the stat, low to high: the chooser's chips. */
export function statOptions(rows: readonly StatCard[], stat: PoolStat): number[] {
  const values = new Set<number>();
  for (const row of rows) {
    const value = statOf(row, stat);
    if (value != null) values.add(value);
  }
  return [...values].sort((left, right) => left - right);
}

export type PoolSortKey = "name" | PoolStat;

/** The pool's order: by name (best match first while searching; it has no direction), or by one stat, low or high first. */
export type PoolSort = { key: PoolSortKey; desc: boolean };

export const nameSort: PoolSort = { key: "name", desc: false };

/** The Sort sheet's rows: Name, then the stats. */
export const SORT_KEYS: readonly { key: PoolSortKey; label: string }[] = [{ key: "name", label: "Name" }, ...POOL_STATS];

/** A new key starts with its useful end first: the cheapest card for Cost and Threat, the strongest for the rest. */
export function sortBy(key: PoolSortKey): PoolSort {
  return { key, desc: key !== "name" && key !== "cost" && key !== "threat" };
}

/** The sort's label: "Name", "Attack". */
export function sortLabel(key: PoolSortKey): string {
  return key === "name" ? "Name" : poolStat(key).label;
}

/** What a screen reader hears on the Sort button: "Sort, by attack, high first", or "Sort, by name". */
export function sortWords(sort: PoolSort): string {
  if (sort.key === "name") return "Sort, by name";
  return `Sort, by ${sortLabel(sort.key).toLowerCase()}, ${sort.desc ? "high" : "low"} first`;
}

/**
 * The cards in the sort's order. By name it keeps the order given (filterPool's: name order, or best match while searching). By a
 * stat it is stable, so cards of one value keep that order, and the cards without the stat come last.
 */
export function sortCards<T extends StatCard>(cards: readonly T[], sort: PoolSort): readonly T[] {
  const key = sort.key;
  if (key === "name") return cards;
  const keyed = cards.map((card, at) => ({ card, at, value: statOf(card, key) }));
  keyed.sort((left, right) => {
    // A card without the stat goes after one with it; two without keep the order given.
    if (left.value == null && right.value == null) return left.at - right.at;
    if (left.value == null) return 1;
    if (right.value == null) return -1;
    const byValue = sort.desc ? right.value - left.value : left.value - right.value;
    return byValue !== 0 ? byValue : left.at - right.at;
  });
  return keyed.map((entry) => entry.card);
}

/** The number a card shows while the pool is sorted by a stat ("3"), or null when sorted by name or the card has none. */
export function sortedStat(card: StatCard, sort: PoolSort): string | null {
  if (sort.key === "name") return null;
  const value = statOf(card, sort.key);
  return value == null ? null : String(value);
}
