// The public tables list's rules (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 10): the filters and what they keep, the order, how a fresh answer of the server joins the rows on screen so that no
// row jumps while the player reads, and how long a table has waited. Pure: the screen asks the server and draws. The server lists at most a hundred tables, and every filter runs here, over that list.
import type { PublicTable } from "../../account/answers-lobby";
import { wordsNow, type Words } from "../../../ui/words";

export type StateTab = "join" | "all" | "play";
export type OpenHandsFilter = "any" | "on" | "off";
export type Order = "longest" | "newest";
export const DIFFICULTIES = ["Easy", "Normal", "Nightmare"] as const;

export type Filters = {
  tab: StateTab;
  /** A scenario id, or null for any. */
  scenario: string | null;
  difficulties: readonly string[];
  openHands: OpenHandsFilter;
  fitsMyDeck: boolean;
  hideNeedsUpdate: boolean;
  order: Order;
};

export const DEFAULT_FILTERS: Filters = { tab: "join", scenario: null, difficulties: [], openHands: "any", fitsMyDeck: false, hideNeedsUpdate: false, order: "longest" };

const TABS: readonly StateTab[] = ["join", "all", "play"];
const ORDERS: readonly Order[] = ["longest", "newest"];
const HANDS: readonly OpenHandsFilter[] = ["any", "on", "off"];

/** The filters a device kept, read back: a value that is not one of ours falls back to its default, field by field. */
export function readFilters(value: unknown): Filters {
  const row = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const difficulties = Array.isArray(row["difficulties"]) ? (row["difficulties"] as unknown[]).filter((each): each is string => (DIFFICULTIES as readonly unknown[]).includes(each)) : [];
  const pick = <T extends string>(field: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(field as T) ? (field as T) : fallback);
  return {
    tab: pick(row["tab"], TABS, DEFAULT_FILTERS.tab),
    scenario: typeof row["scenario"] === "string" && row["scenario"].length > 0 && row["scenario"].length <= 64 ? row["scenario"] : null,
    difficulties: [...new Set(difficulties)],
    openHands: pick(row["openHands"], HANDS, "any"),
    fitsMyDeck: row["fitsMyDeck"] === true,
    hideNeedsUpdate: row["hideNeedsUpdate"] === true,
    order: pick(row["order"], ORDERS, "longest"),
  };
}

/** A chip of the active filters: the words and the filters with that one cleared. The state tab and the order are not chips. */
export type FilterChip = { id: string; label: string; cleared: Filters };

/** The active filters as removable chips, in the sheet's order. `scenarioName` words the scenario. */
export function chipsOf(filters: Filters, scenarioName: (id: string) => string, w: Words = wordsNow()): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.scenario !== null) chips.push({ id: "scenario", label: scenarioName(filters.scenario), cleared: { ...filters, scenario: null } });
  for (const level of filters.difficulties) chips.push({ id: `difficulty-${level}`, label: level, cleared: { ...filters, difficulties: filters.difficulties.filter((each) => each !== level) } });
  if (filters.openHands !== "any") chips.push({ id: "open-hands", label: w.onPubChipOpenHands({ value: (filters.openHands === "on" ? w.onPubOnWord : w.onPubOffWord).toLowerCase() }), cleared: { ...filters, openHands: "any" } });
  if (filters.fitsMyDeck) chips.push({ id: "fits", label: w.onPubChipFits, cleared: { ...filters, fitsMyDeck: false } });
  if (filters.hideNeedsUpdate) chips.push({ id: "update", label: w.onPubChipNoUpdate, cleared: { ...filters, hideNeedsUpdate: false } });
  return chips;
}

/** The filters with every filter cleared; the state tab and the order stay. */
export const clearedFilters = (filters: Filters): Filters => ({ ...DEFAULT_FILTERS, tab: filters.tab, order: filters.order });

/** What a table is checked against: this app's engine version and the heroes of the deck "Fits my deck" means (null when the player has no saved deck). */
export type Context = { engine: number; myHeroes: readonly string[] | null };

/** A table that plays a newer engine than this app: Update to join. */
export const needsUpdate = (table: PublicTable, engine: number): boolean => table.engine > engine;

/** Whether the host holds none of the heroes of the player's deck, so the two decks can sit at one table. With no deck the filter keeps every table. */
export const fitsDeck = (table: PublicTable, myHeroes: readonly string[] | null): boolean => myHeroes === null || !table.heroes.some((hero) => myHeroes.includes(hero));

const inTab = (table: PublicTable, tab: StateTab): boolean => (tab === "play" ? table.state === "playing" : tab === "join" ? table.state !== "playing" : true);

/** The tables of the state tab: the denominator of "N of M tables match". */
export const inTabOf = (tables: readonly PublicTable[], filters: Filters): PublicTable[] => tables.filter((table) => inTab(table, filters.tab));

function kept(table: PublicTable, filters: Filters, context: Context): boolean {
  if (filters.scenario !== null && table.scenarioId !== filters.scenario) return false;
  if (filters.difficulties.length > 0 && !filters.difficulties.includes(table.difficulty ?? "")) return false;
  if (filters.openHands !== "any" && table.options.openHands !== (filters.openHands === "on")) return false;
  if (filters.fitsMyDeck && !fitsDeck(table, context.myHeroes)) return false;
  return !(filters.hideNeedsUpdate && needsUpdate(table, context.engine));
}

/** The tables the filters keep, in the order asked. The sort is stable: two tables opened in one millisecond keep the server's order. */
export function visibleTables(tables: readonly PublicTable[], filters: Filters, context: Context): PublicTable[] {
  const found = inTabOf(tables, filters).filter((table) => kept(table, filters, context));
  return found.sort((a, b) => (filters.order === "longest" ? a.createdAt - b.createdAt : b.createdAt - a.createdAt));
}

/** A row on screen: the table as the server last said it, and when it dropped out of the answer (null while it is in it). */
/** The list did not load and holds nothing from an earlier ask: the screen says so and offers Try again. Rows that the filters hide are not this case (the filters' own empty state shows, with the failed line above the list). */
export const failedWithNoList = (status: "loading" | "ready" | "failed" | "signed-out", loaded: readonly ShownRow[]): boolean => status === "failed" && loaded.length === 0;

export type ShownRow = { table: PublicTable; goneAt: number | null };

/** How long a table that left the list stays on screen, marked, so a row does not vanish under a finger. */
export const GONE_MS = 20_000;

/**
 * Joins a fresh answer to the rows on screen: a table still listed is updated in place, a table that dropped out stays marked for `GONE_MS` and then goes, and a new table is added after the rows already shown,
 * so nothing moves under the player's finger. `resort` (the player changed a filter or pulled to refresh) drops the old order and the marked rows and starts again from the answer.
 */
export function mergeRows(shown: readonly ShownRow[], fresh: readonly PublicTable[], now: number, resort: boolean): ShownRow[] {
  const answered = new Map(fresh.map((table) => [table.code, table]));
  if (resort) return fresh.map((table) => ({ table, goneAt: null }));
  const rows: ShownRow[] = [];
  for (const row of shown) {
    const table = answered.get(row.table.code);
    if (table) rows.push({ table, goneAt: null });
    else if (row.goneAt === null) rows.push({ table: row.table, goneAt: now });
    else if (now - row.goneAt <= GONE_MS) rows.push(row);
  }
  const known = new Set(shown.map((row) => row.table.code));
  for (const table of fresh) if (!known.has(table.code)) rows.push({ table, goneAt: null });
  return rows;
}

/**
 * The rows to draw: the filters keep or drop each row, and the order is the one the rows came in (`mergeRows`, or `sortedRows` after a refresh). A row that dropped out of the answer stays while the filters keep its table.
 */
export function drawnRows(rows: readonly ShownRow[], filters: Filters, context: Context): ShownRow[] {
  const keep = new Set(visibleTables(rows.map((row) => row.table), filters, context).map((table) => table.code));
  return rows.filter((row) => keep.has(row.table.code));
}

/** The first answer, and each answer after a filter changed, is sorted by the order asked; later answers keep the order on screen. */
export const sortedRows = (rows: readonly ShownRow[], order: Order): ShownRow[] => [...rows].sort((a, b) => (order === "longest" ? a.table.createdAt - b.table.createdAt : b.table.createdAt - a.table.createdAt));

/** How long a table has waited, as the row says it: "waits 4 min", at least one minute, then hours and days. */
export function waitLabel(createdAt: number, now: number): string {
  const minutes = Math.max(1, Math.floor((now - createdAt) / 60_000));
  if (minutes < 60) return `waits ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `waits ${hours} h` : `waits ${Math.floor(hours / 24)} d`;
}
