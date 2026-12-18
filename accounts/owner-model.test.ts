// The figures of the owner's statistics page (owner-model.ts), which the browser works out from the games.
import { describe, expect, it } from "vitest";

import type { OwnerCounter, OwnerGame } from "../stats/owner-types.ts";
import { cleanFilter, csvField, csvOf, dayShift, daySeries, devicesIn, deviceSeries, enemyRows, filterGames, heroRows, histogram, inWindow, median, percent, rangeStart, rateRows, scenarioRows, slotsOf, versionRows, type OwnerFilter } from "./owner-model.ts";

const base: OwnerGame = {
  day: "2026-12-16",
  scenario: "passage-through-mirkwood",
  kind: "standalone",
  difficulty: "Normal",
  modeCard: null,
  seats: 1,
  lineups: ["01001,01002,01003"],
  decks: "own",
  result: "won",
  lossCause: null,
  rounds: 6,
  score: 100,
  threats: [35],
  minutes: 40,
  engine: 3,
  heroesDestroyed: 0,
  verified: false,
  enemies: [["Forest Spider", 2]],
  feats: ["the-road-goes-ever-on"],
};
const game = (over: Partial<OwnerGame>): OwnerGame => ({ ...base, ...over });
const all: OwnerFilter = { range: "all", scenario: "", kind: "", difficulty: "", seats: "", result: "", verified: false };

describe("the owner page's figures", () => {
  it("counts days across a month and a year", () => {
    expect(dayShift("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayShift("2026-03-01", -1)).toBe("2026-02-28");
    expect(rangeStart("7", "2026-12-17")).toBe("2026-12-11");
    expect(rangeStart("all", "2026-12-17")).toBe("");
  });

  it("keeps the games of the range and of every field the filter names", () => {
    const games = [game({ day: "2026-12-17" }), game({ day: "2026-12-10" }), game({ day: "2026-12-17", seats: 2, result: "lost", verified: true })];
    expect(filterGames(games, { ...all, range: "7" }, "2026-12-17")).toHaveLength(2);
    expect(filterGames(games, { ...all, seats: "2" }, "2026-12-17")).toEqual([games[2]]);
    expect(filterGames(games, { ...all, verified: true, result: "lost" }, "2026-12-17")).toEqual([games[2]]);
    expect(filterGames(games, { ...all, result: "won", seats: "2" }, "2026-12-17")).toEqual([]);
  });

  it("works out shares and medians, and none with no value", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(1, 0)).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("counts a game once for each value it has, the most games first", () => {
    const rows = rateRows([game({ lineups: ["a", "b"] }), game({ lineups: ["a"], result: "lost" })], (one) => one.lineups);
    expect(rows).toEqual([
      { key: "a", games: 2, wins: 1 },
      { key: "b", games: 1, wins: 1 },
    ]);
  });

  it("gives each scenario its medians, the cause it is lost by most and the day it was last played", () => {
    const [row] = scenarioRows([game({ rounds: 4, minutes: null }), game({ rounds: 8, result: "lost", lossCause: "threat", day: "2026-12-17", threats: [50, 20] }), game({ result: "lost", lossCause: "threat" })]);
    expect(row).toMatchObject({ games: 3, wins: 1, rounds: 6, minutes: 40, threat: 35, cause: "threat", last: "2026-12-17" });
  });

  it("counts a hero once a game, by seats and scenarios", () => {
    const rows = heroRows([game({}), game({ seats: 2, lineups: ["01001", "01004"], scenario: "journey-down-the-anduin" })]);
    expect(rows.find((row) => row.key === "01001")).toMatchObject({ games: 2, solo: 1, twoHanded: 1, scenarios: 2 });
    expect(rows.find((row) => row.key === "01004")).toMatchObject({ games: 1, twoHanded: 1 });
  });

  it("adds up the enemies destroyed and the games that destroyed them", () => {
    expect(enemyRows([game({}), game({ enemies: [["Forest Spider", 1], ["Hill Troll", 1]] })])).toEqual([
      { key: "Forest Spider", destroyed: 3, games: 2 },
      { key: "Hill Troll", destroyed: 1, games: 1 },
    ]);
  });

  it("lists every day of a range, a day with no game too", () => {
    expect(daySeries([game({ day: "2026-12-15", result: "lost" }), game({ day: "2026-12-17" })], "2026-12-15", "2026-12-17")).toEqual([
      { key: "2026-12-15", won: 0, lost: 1 },
      { key: "2026-12-16", won: 0, lost: 0 },
      { key: "2026-12-17", won: 1, lost: 0 },
    ]);
  });

  it("puts values in buckets with none missing", () => {
    expect(histogram([1, 3, 3], 1)).toEqual([
      { key: "1", n: 1 },
      { key: "2", n: 0 },
      { key: "3", n: 2 },
    ]);
    expect(histogram([0, 14, 31], 15).map((row) => row.key)).toEqual(["0–14", "15–29", "30–44"]);
    expect(histogram([], 5)).toEqual([]);
  });

  it("sums the counters of a slot over the versions, oldest slot first, and lists a slot's versions", () => {
    const counters: OwnerCounter[] = [
      { period: "day", slot: "2026-12-17", app: "phone", version: "1.23.1", n: 5 },
      { period: "day", slot: "2026-12-17", app: "phone", version: "1.23.0", n: 2 },
      { period: "day", slot: "2026-12-16", app: "web", version: "1.23.0", n: 1 },
      { period: "month", slot: "2026-12", app: "phone", version: "1.23.1", n: 9 },
    ];
    expect(deviceSeries(counters, "day")).toEqual([
      { key: "2026-12-16", total: 1, apps: { web: 1 } },
      { key: "2026-12-17", total: 7, apps: { phone: 7 } },
    ]);
    expect(versionRows(counters, "day", "2026-12-17").map((row) => row.version)).toEqual(["1.23.1", "1.23.0"]);
  });

  it("writes CSV a spreadsheet reads as text, names in place of ids", () => {
    expect(csvField('say "hi", then')).toBe('"say ""hi"", then"');
    expect(csvField("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvField(null)).toBe("");
    const csv = csvOf([game({ seats: 2, lineups: ["01001", "01002"], threats: [30, 31] })], (code) => `Hero ${code}`, () => "Passage");
    const [head, line] = csv.trim().split("\r\n");
    expect(head.split(",")).toHaveLength(21);
    expect(line).toContain("Passage");
    expect(line).toContain("Hero 01001,Hero 01002");
    expect(line).toContain("Forest Spider ×2");
  });

  it("keeps a saved filter only where it is still a choice", () => {
    const games = [game({ seats: 2 })];
    expect(cleanFilter({ range: "30", scenario: "passage-through-mirkwood", seats: "2", result: "lost", verified: true }, games)).toEqual({ ...all, range: "30", scenario: "passage-through-mirkwood", seats: "2", verified: true });
    // A scenario no game holds, a range the bar does not offer and a verified that is not true are dropped, so the page opens on every game.
    expect(cleanFilter({ range: "abc", scenario: "gone", kind: 3, verified: "false" }, games)).toEqual(all);
    expect(cleanFilter(null, games)).toEqual(all);
    expect(cleanFilter("x", games)).toEqual(all);
  });

  it("counts the games of whole days before today, today left out", () => {
    const games = [game({ day: "2026-12-17" }), game({ day: "2026-12-16" }), game({ day: "2026-12-10" }), game({ day: "2026-12-09" }), game({ day: "2026-12-03" })];
    expect(inWindow(games, "2026-12-17", 7, 1)).toBe(2);
    expect(inWindow(games, "2026-12-17", 14, 8)).toBe(2);
  });

  it("names the read's own week and month and the ones before, across a year", () => {
    expect(slotsOf("2026-12-17")).toEqual({ yesterday: "2026-12-16", dayBefore: "2026-12-15", week: "2026-W51", weekBefore: "2026-W50", month: "2026-12", monthBefore: "2026-11" });
    expect(slotsOf("2027-01-01")).toMatchObject({ week: "2026-W53", month: "2027-01", monthBefore: "2026-12" });
  });

  it("gives no figure for a slot with no counter, not the newest slot that has one", () => {
    const counters: OwnerCounter[] = [{ period: "week", slot: "2026-W50", app: "phone", version: "1", n: 40 }];
    expect(devicesIn(counters, "week", "2026-W51")).toBeNull();
    expect(devicesIn(counters, "week", "2026-W50")).toBe(40);
  });
});
