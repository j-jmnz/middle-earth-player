// What the Feats screen's two levels show (docs/design-system-feats.md, Feats screen, A family's page): the tile of each family, Latest, a family's page and the search results grouped by family. Pure, so a test
// reads it. Each family counts its own feats earned; nothing here adds the families together or tells a share (docs/brief.md, Feats).
import { TIERS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import { featMatches, isSearching } from "./search";
import type { ShowOption } from "./words";

/** Badges in a tile's stack. */
export const STACK_SIZE = 3;
/** Feats in Latest. */
export const LATEST_SIZE = 4;

export type StackBadge = { featId: string; earned: boolean };
export type FamilyTile = { tier: Tier; earned: number; total: number; stack: readonly StackBadge[] };

const featsOf = (catalogue: readonly Feat[], tier: Tier): Feat[] => catalogue.filter((feat) => feat.tier === tier);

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
    const stack = [...earned.map((featId) => ({ featId, earned: true })), ...ahead.map((featId) => ({ featId, earned: false }))].slice(0, STACK_SIZE);
    return { tier, earned: earned.length, total: whole.length, stack };
  });
}

/** The last feats earned, the latest first: none for a player with none earned. */
export const latestIds = (earnedOrder: readonly string[]): string[] => earnedOrder.slice(-LATEST_SIZE).reverse();

export type FamilyCell = { feat: Feat; earnedAt: number | null };

/** A family's cells in the catalogue's order, for the Show choice. `earnedAt` is the stored time of each feat earned. */
export function familyCells(catalogue: readonly Feat[], tier: Tier, show: ShowOption, earnedAt: ReadonlyMap<string, number>): FamilyCell[] {
  return featsOf(catalogue, tier)
    .map((feat) => ({ feat, earnedAt: earnedAt.get(feat.id) ?? null }))
    .filter((cell) => show === "all" || (show === "earned") === (cell.earnedAt != null));
}

export type FamilyPage = { tier: Tier; earned: number; total: number; cells: FamilyCell[] };

/** The page of one family: its counts (of the whole family, whatever Show hides) and its cells. */
export function familyPage(catalogue: readonly Feat[], tier: Tier, show: ShowOption, earnedAt: ReadonlyMap<string, number>): FamilyPage {
  const whole = featsOf(catalogue, tier);
  return { tier, earned: whole.filter((feat) => earnedAt.has(feat.id)).length, total: whole.length, cells: familyCells(catalogue, tier, show, earnedAt) };
}

export type ResultGroup = { tier: Tier; cells: FamilyCell[] };

/** The feats a query finds in every family, grouped by family in the catalogue's order; a family with no match is left out, and a query with no word finds none. */
export function resultGroups(catalogue: readonly Feat[], query: string, earnedAt: ReadonlyMap<string, number>): ResultGroup[] {
  if (!isSearching(query)) return [];
  return TIERS.flatMap((tier) => {
    const cells = featsOf(catalogue, tier)
      .filter((feat) => featMatches(feat, query))
      .map((feat) => ({ feat, earnedAt: earnedAt.get(feat.id) ?? null }));
    return cells.length > 0 ? [{ tier, cells }] : [];
  });
}

/** How many feats the groups hold. */
export const resultCount = (groups: readonly ResultGroup[]): number => groups.reduce((sum, group) => sum + group.cells.length, 0);

/** Whether a route param names a family. */
export const isTier = (value: string | null): value is Tier => value != null && (TIERS as readonly string[]).includes(value);

/** Cells in a line of the grid, on a family's page and in the search results. */
export const COLUMNS = 3;

export type GridItem =
  | { type: "head"; id: string; tier: Tier }
  | { type: "line"; id: string; cells: readonly FamilyCell[] };

function lines(prefix: string, cells: readonly FamilyCell[]): GridItem[] {
  const items: GridItem[] = [];
  for (let at = 0; at < cells.length; at += COLUMNS) items.push({ type: "line", id: `${prefix}-${cells[at]?.feat.id}`, cells: cells.slice(at, at + COLUMNS) });
  return items;
}

/** A family page's cells as lines of three. */
export const pageItems = (cells: readonly FamilyCell[]): GridItem[] => lines("page", cells);

/** The search results as a family heading over lines of three, for each family that has a match. */
export const resultItems = (groups: readonly ResultGroup[]): GridItem[] => groups.flatMap((group) => [{ type: "head" as const, id: `head-${group.tier}`, tier: group.tier }, ...lines(group.tier, group.cells)]);
