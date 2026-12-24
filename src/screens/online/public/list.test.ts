// The public tables list's rules (public/list.ts): the filters, the chips, the merge that keeps rows in place, and the wait label.
import { describe, expect, it } from "vitest";

import type { PublicTable } from "../../account/answers-lobby";
import { TABLES } from "../../../ui/words";
import { chipsOf, clearedFilters, DEFAULT_FILTERS, drawnRows, failedWithNoList, GONE_MS, mergeRows, needsUpdate, readFilters, sortedRows, visibleTables, waitLabel, type Context, type Filters } from "./list";

const table = (code: string, over: Partial<PublicTable> = {}): PublicTable => ({
  code: code.padEnd(22, "A"), state: "open", scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", host: { publicId: "H".repeat(22), displayName: "Bree-Anna" }, guest: null,
  heroes: ["01001", "01002"], threat: 28, options: { openHands: false, spectators: true }, engine: 27, createdAt: 1000, updatedAt: 1000, ...over,
});
const context: Context = { engine: 27, myHeroes: ["01001"] };
const codes = (rows: readonly PublicTable[]): string[] => rows.map((row) => row.code[0] ?? "");
const filters = (over: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, ...over });

describe("the state tabs and filters", () => {
  const tables = [table("a", { createdAt: 3 }), table("b", { state: "full", createdAt: 2 }), table("c", { state: "playing", createdAt: 1 }), table("d", { createdAt: 4, difficulty: "Nightmare", options: { openHands: true, spectators: false }, heroes: ["09999"] })];
  it("shows open and just-filled tables under Can join now, all under All and the ones in play under In play", () => {
    expect(codes(visibleTables(tables, filters({ tab: "join" }), context))).toEqual(["b", "a", "d"]);
    expect(codes(visibleTables(tables, filters({ tab: "all" }), context))).toEqual(["c", "b", "a", "d"]);
    expect(codes(visibleTables(tables, filters({ tab: "play" }), context))).toEqual(["c"]);
  });
  it("orders by the wait, longest or newest first", () => {
    expect(codes(visibleTables(tables, filters({ tab: "all", order: "newest" }), context))).toEqual(["d", "a", "b", "c"]);
  });
  it("filters by scenario, difficulty (several), Open hands, Fits my deck and a newer engine", () => {
    expect(codes(visibleTables(tables, filters({ tab: "all", scenario: "x" }), context))).toEqual([]);
    expect(codes(visibleTables(tables, filters({ tab: "all", difficulties: ["Nightmare"] }), context))).toEqual(["d"]);
    expect(codes(visibleTables(tables, filters({ tab: "all", difficulties: ["Nightmare", "Normal"] }), context))).toHaveLength(4);
    expect(codes(visibleTables(tables, filters({ tab: "all", openHands: "on" }), context))).toEqual(["d"]);
    expect(codes(visibleTables(tables, filters({ tab: "all", openHands: "off" }), context))).toEqual(["c", "b", "a"]);
    expect(codes(visibleTables(tables, filters({ tab: "all", fitsMyDeck: true }), context))).toEqual(["d"]);
    expect(codes(visibleTables(tables, filters({ tab: "all", fitsMyDeck: true }), { ...context, myHeroes: null }))).toHaveLength(4);
    const newer = [table("n", { engine: 28 }), ...tables];
    expect(needsUpdate(newer[0] as PublicTable, 27)).toBe(true);
    expect(codes(visibleTables(newer, filters({ hideNeedsUpdate: true }), context))).not.toContain("n");
    expect(codes(visibleTables(newer, filters({}), context))).toContain("n");
  });
});

describe("the chips", () => {
  it("lists each active filter, and a chip removes only its own", () => {
    const active = filters({ scenario: "a-journey-along-the-anduin", difficulties: ["Normal", "Easy"], openHands: "off", fitsMyDeck: true, hideNeedsUpdate: true, tab: "all", order: "newest" });
    const chips = chipsOf(active, () => "Journey Along the Anduin");
    expect(chips.map((chip) => chip.label)).toEqual(["Journey Along the Anduin", "Normal", "Easy", "Open hands off", "Fits my deck", "Needs no update"]);
    expect(chipsOf(active, () => "", TABLES.es).map((chip) => chip.label)).toContain(`Manos abiertas ${TABLES.es.onPubOffWord.toLowerCase()}`);
    expect(chips[1]?.cleared.difficulties).toEqual(["Easy"]);
    expect(chips[3]?.cleared.openHands).toBe("any");
    expect(clearedFilters(active)).toEqual({ ...DEFAULT_FILTERS, tab: "all", order: "newest" });
    expect(chipsOf(DEFAULT_FILTERS, () => "")).toEqual([]);
  });
});

describe("the kept filters", () => {
  it("read back field by field, with a default for what is not ours", () => {
    expect(readFilters(null)).toEqual(DEFAULT_FILTERS);
    expect(readFilters({ tab: "all", scenario: "s", difficulties: ["Normal", "Normal", "Hard", 3], openHands: "on", fitsMyDeck: true, hideNeedsUpdate: "yes", order: "newest" })).toEqual({ tab: "all", scenario: "s", difficulties: ["Normal"], openHands: "on", fitsMyDeck: true, hideNeedsUpdate: false, order: "newest" });
    expect(readFilters({ tab: "x", order: 4, openHands: [], scenario: "" })).toEqual(DEFAULT_FILTERS);
  });
});

describe("mergeRows", () => {
  const first = mergeRows([], [table("a"), table("b")], 0, true);
  it("keeps the rows on screen in place, adds a new table after them and updates one in place", () => {
    const next = mergeRows(first, [table("c", { createdAt: 1 }), table("b", { updatedAt: 9 }), table("a")], 5, false);
    expect(codes(next.map((row) => row.table))).toEqual(["a", "b", "c"]);
    expect(next[1]?.table.updatedAt).toBe(9);
  });
  it("marks a table that left the list, keeps it for a moment and then drops it", () => {
    const left = mergeRows(first, [table("a")], 10, false);
    expect(left.map((row) => row.goneAt)).toEqual([null, 10]);
    expect(mergeRows(left, [table("a")], 10 + GONE_MS, false)).toHaveLength(2);
    expect(mergeRows(left, [table("a")], 11 + GONE_MS, false)).toHaveLength(1);
    expect(mergeRows(left, [table("a"), table("b")], 12, false).map((row) => row.goneAt)).toEqual([null, null]);
  });
  it("starts again from the answer when the player changed a filter or refreshed", () => {
    const left = mergeRows(first, [table("a")], 10, false);
    expect(mergeRows(left, [table("z"), table("a")], 11, true).map((row) => row.table.code[0])).toEqual(["z", "a"]);
  });
  it("draws the rows the filters keep in the order on screen, and sorts on request", () => {
    const rows = mergeRows([], [table("a", { createdAt: 5 }), table("b", { createdAt: 2, difficulty: "Easy" })], 0, true);
    expect(drawnRows(rows, filters({ difficulties: ["Easy"] }), context).map((row) => row.table.code[0])).toEqual(["b"]);
    expect(drawnRows(rows, filters({}), context).map((row) => row.table.code[0])).toEqual(["a", "b"]);
    expect(sortedRows(rows, "longest").map((row) => row.table.code[0])).toEqual(["b", "a"]);
  });
});

describe("waitLabel", () => {
  it("says minutes, at least one, then hours and days", () => {
    expect(waitLabel(0, 10_000)).toBe("waits 1 min");
    expect(waitLabel(0, 4 * 60_000 + 5000)).toBe("waits 4 min");
    expect(waitLabel(0, 125 * 60_000)).toBe("waits 2 h");
    expect(waitLabel(0, 49 * 3600_000)).toBe("waits 2 d");
  });
});

describe("the did-not-load state", () => {
  const loaded = [{ table: table("a"), goneAt: null }];
  it("shows when the ask failed and no row was ever loaded", () => {
    expect(failedWithNoList("failed", [])).toBe(true);
  });
  it("does not show when rows were loaded, even if the filters hide every one of them", () => {
    const hidden = drawnRows(loaded, filters({ scenario: "x" }), context);
    expect(hidden).toEqual([]);
    expect(failedWithNoList("failed", loaded)).toBe(false);
  });
  it("does not show for another status", () => {
    for (const status of ["loading", "ready", "signed-out"] as const) expect(failedWithNoList(status, [])).toBe(false);
  });
});
