// What the Feats screen's two levels show (docs/design-system-feats.md, Feats screen, A family's page): the tile of each family, Latest, a family's page and the search results grouped by family. Pure, so a test
// reads it. Each family has a count of its own feats earned and a meter; nothing here adds the families together or gives a percentage as text (docs/brief.md, Feats).
import { TIERS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import { wordsNow, type Words } from "../../ui/words";
import { featMatches, isSearching } from "./search";
import type { ShowOption } from "./words";

/** Badges in a tile's stack. */
export const STACK_SIZE = 3;
/** Feats in Latest. */
export const LATEST_SIZE = 4;

export type StackBadge = { featId: string };
export type FamilyTile = { tier: Tier; earned: number; total: number; stack: readonly StackBadge[] };

const featsOf = (catalogue: readonly Feat[], tier: Tier): Feat[] => catalogue.filter((feat) => feat.tier === tier);

/** How many of `feats` are earned: the one count a tile and a page both show. */
const countEarned = (feats: readonly Feat[], has: (id: string) => boolean): number => feats.filter((feat) => has(feat.id)).length;

/** Items cut into lines of `size`; the last line may be shorter. */
export function inLines<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let at = 0; at < items.length; at += size) out.push(items.slice(at, at + size));
  return out;
}

/** The empty places that keep each item of a short line as wide as in a full one. */
export const fillersOf = (line: readonly unknown[], size: number): number => Math.max(0, size - line.length);

/**
 * The tile of each family, in the catalogue's order. The stack holds up to three badges: the feats earned, the latest first, then the feats not earned in the catalogue's order. `earnedOrder` is the ids in the
 * order earned.
 */
export function familyTiles(catalogue: readonly Feat[], earnedOrder: readonly string[]): FamilyTile[] {
  const earnedSet = new Set(earnedOrder);
  return TIERS.map((tier) => {
    const whole = featsOf(catalogue, tier);
    const own = new Set(whole.map((feat) => feat.id));
    const earned = earnedOrder.filter((id) => own.has(id)).reverse();
    const ahead = whole.filter((feat) => !earnedSet.has(feat.id)).map((feat) => feat.id);
    const stack = [...earned.map((featId) => ({ featId })), ...ahead.map((featId) => ({ featId }))].slice(0, STACK_SIZE);
    return { tier, earned: countEarned(whole, earnedSet.has.bind(earnedSet)), total: whole.length, stack };
  });
}

/** The last feats earned, the newest by the time earned first and the row's place in `earnedOrder` only to break a tie: none for a player with none earned. */
export function latestIds(earnedOrder: readonly string[], earnedAt: ReadonlyMap<string, number>): string[] {
  const place = new Map(earnedOrder.map((id, at) => [id, at]));
  const stamp = (id: string) => earnedAt.get(id) ?? 0;
  return [...earnedOrder].sort((a, b) => stamp(b) - stamp(a) || (place.get(b) ?? 0) - (place.get(a) ?? 0)).slice(0, LATEST_SIZE);
}

export type FamilyCell = { feat: Feat; earnedAt: number | null };

const cellsOf = (feats: readonly Feat[], earnedAt: ReadonlyMap<string, number>): FamilyCell[] => feats.map((feat) => ({ feat, earnedAt: earnedAt.get(feat.id) ?? null }));

/** A family's cells in the catalogue's order, for the Show choice. `earnedAt` is the stored time of each feat earned. */
function familyCells(catalogue: readonly Feat[], tier: Tier, show: ShowOption, earnedAt: ReadonlyMap<string, number>): FamilyCell[] {
  return cellsOf(featsOf(catalogue, tier), earnedAt).filter((cell) => show === "all" || (show === "earned") === (cell.earnedAt != null));
}

export type FamilyPage = { tier: Tier; earned: number; total: number; cells: FamilyCell[] };

/** The page of one family: its counts (of the whole family, whatever Show hides) and its cells. */
export function familyPage(catalogue: readonly Feat[], tier: Tier, show: ShowOption, earnedAt: ReadonlyMap<string, number>): FamilyPage {
  const whole = featsOf(catalogue, tier);
  return { tier, earned: countEarned(whole, (id) => earnedAt.has(id)), total: whole.length, cells: familyCells(catalogue, tier, show, earnedAt) };
}

export type ResultGroup = { tier: Tier; cells: FamilyCell[] };

/** The feats a query finds in every family, grouped by family in the catalogue's order; a family with no match is left out, and a query with no word finds none. */
export function resultGroups(catalogue: readonly Feat[], query: string, earnedAt: ReadonlyMap<string, number>, w: Words = wordsNow()): ResultGroup[] {
  if (!isSearching(query)) return [];
  return TIERS.flatMap((tier) => {
    const cells = cellsOf(featsOf(catalogue, tier).filter((feat) => featMatches(feat, query, w)), earnedAt);
    return cells.length > 0 ? [{ tier, cells }] : [];
  });
}

/** How many feats the groups hold. */
export const resultCount = (groups: readonly ResultGroup[]): number => groups.reduce((sum, group) => sum + group.cells.length, 0);

/** Whether a route param names a family. */
export const isTier = (value: string | null): value is Tier => value != null && (TIERS as readonly string[]).includes(value);

/** Cells in a line of the grid on a phone, on a family's page and in the search results; a wider column holds more (`gridFit`, grid-fit.ts). */
export const COLUMNS = 3;

/** What the right pane of an expanded window holds: the printed lists on the Achievements part, the results while a query is in the field, else the selected family. */
export type RightPane = "lists" | "results" | "family";

export const rightPane = (lists: boolean, searching: boolean): RightPane => (lists ? "lists" : searching ? "results" : "family");

export type RowItem = { type: "row"; id: string; cell: FamilyCell };

export type GridItem =
  | { type: "head"; id: string; tier: Tier }
  | { type: "line"; id: string; cells: readonly FamilyCell[] };

const lines = (prefix: string, cells: readonly FamilyCell[], columns: number): GridItem[] => inLines(cells, columns).map((line) => ({ type: "line", id: `${prefix}-${columns}-${line[0]?.feat.id}`, cells: line }));

/** A family page's cells as lines of `columns` (three on a phone). */
export const pageItems = (cells: readonly FamilyCell[], columns: number = COLUMNS): GridItem[] => lines("page", cells, columns);

/** The search results as a family heading over lines of `columns`, for each family that has a match. */
export const resultItems = (groups: readonly ResultGroup[], columns: number = COLUMNS): GridItem[] =>
  groups.flatMap((group) => [{ type: "head" as const, id: `head-${group.tier}`, tier: group.tier }, ...lines(group.tier, group.cells, columns)]);

/** A family page's cells as one row each, in the same order, for the list view. */
export const pageRows = (cells: readonly FamilyCell[]): RowItem[] => cells.map((cell) => ({ type: "row", id: `row-${cell.feat.id}`, cell }));
