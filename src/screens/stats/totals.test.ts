// The totals on the device (totals.ts, api.ts, totals-schema.ts): the call's checks, the copy a day long, the tap's order (session, device, request) and that a stats server that is not live asks and keeps nothing.
import { afterEach, describe, expect, it } from "vitest";

import type { Totals } from "../../../stats/totals-types.ts";
import { getTotals, type TotalsFetch } from "./api";
import { heroFigure, questFigure } from "../profile/compare";
import { STATS_HOST } from "./host";
import type { RecordPlace } from "./record";
import { readTotals } from "./totals-schema";
import { loadTotals, parseCopy, resetTotals, serializeCopy, totalsStore, TOTALS_MAX_AGE_MS } from "./totals";
import { storagePlace } from "./device-record";

const slice = (games: number, wins: number): Totals["all"] => ({
  games,
  wins,
  byMonth: [{ month: "2026-12", games }],
  bySeats: [{ seats: 1, games }],
  scenarios: [{ id: "passage-through-mirkwood", games: 40, wins: 28, rounds: { won: { q1: 4, median: 5, q3: 7 } }, byDifficulty: [], lossCauses: [], enemies: [], lineups: [] }],
  heroes: [{ code: "01001", games: 20, wins: 5, bySeats: [] }],
  lineups: [],
  difficulties: [],
  modeCards: [],
  decks: [],
  feats: [{ id: "the-road-goes-ever-on", games: 24 }],
});
const sample = (): Totals => ({ version: 1, madeAt: Date.UTC(2026, 11, 14), floor: 10, all: slice(1200, 700), verified: slice(900, 500) });

const answer = (status: number, body: unknown): TotalsFetch => async () => ({ status, json: async () => body });
const memoryPlace = (start: string | null = null): RecordPlace & { value: string | null } => {
  const place = { value: start, get: async () => place.value, set: async (next: string) => void (place.value = next) };
  return place;
};

afterEach(() => resetTotals());

describe("getTotals", () => {
  it("reads a document of version 1", async () => {
    expect(await getTotals(answer(200, sample()))).toEqual(sample());
  });

  it("gives null for a bad status, a document of another version or kind, a missing field and a throw", async () => {
    expect(await getTotals(answer(503, sample()))).toBeNull();
    expect(await getTotals(answer(200, { ...sample(), version: 2 }))).toBeNull();
    expect(await getTotals(answer(200, "text"))).toBeNull();
    expect(readTotals({ ...sample(), all: { ...sample().all, heroes: "none" } })).toBeNull();
    expect(await getTotals(async () => Promise.reject(new Error("offline")))).toBeNull();
  });

  it("sends a GET with no body, credential or cookie header", async () => {
    let seen: { url: string; init: Parameters<TotalsFetch>[1] } | null = null;
    await getTotals(async (url, init) => {
      seen = { url, init };
      return { status: 200, json: async () => sample() };
    });
    expect(seen).not.toBeNull();
    const { url, init } = seen as unknown as { url: string; init: Record<string, unknown> };
    expect(url).toBe(`${STATS_HOST}/totals`);
    expect(init["method"]).toBe("GET");
    expect(Object.keys(init["headers"] as object)).toEqual(["accept"]);
    expect(init["body"]).toBeUndefined();
  });
});

describe("the copy on the device", () => {
  const now = Date.UTC(2026, 11, 14, 12);
  it("is used for less than a day and not after", () => {
    expect(parseCopy(serializeCopy(sample(), now - 1000), now)?.totals).toEqual(sample());
    expect(parseCopy(serializeCopy(sample(), now - TOTALS_MAX_AGE_MS), now)).toBeNull();
    expect(parseCopy(serializeCopy(sample(), now + 1000), now)).toBeNull();
  });

  it("is dropped when it is not a document", () => {
    expect(parseCopy(null, now)).toBeNull();
    expect(parseCopy("{", now)).toBeNull();
    expect(parseCopy(JSON.stringify({ at: now, totals: { version: 1 } }), now)).toBeNull();
  });

  it("keeps a storage that throws from breaking the place", async () => {
    const place = storagePlace(() => ({ getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } }), "k");
    await expect(place.set("x")).resolves.toBeUndefined();
    expect(await place.get()).toBeNull();
  });
});

describe("loadTotals", () => {
  const now = () => Date.UTC(2026, 11, 14, 12);

  it("asks nothing and keeps nothing while the stats server is not live", async () => {
    let calls = 0;
    const place = memoryPlace();
    await loadTotals({ live: false, place, now, fetcher: async () => { calls += 1; return { status: 200, json: async () => sample() }; } });
    expect(calls).toBe(0);
    expect(place.value).toBeNull();
    expect(totalsStore.getState()).toEqual({ totals: null, at: null, status: "idle" });
  });

  it("asks once, keeps the answer in memory and on the device, and then answers from memory", async () => {
    let calls = 0;
    const place = memoryPlace();
    const fetcher: TotalsFetch = async () => { calls += 1; return { status: 200, json: async () => sample() }; };
    await loadTotals({ live: true, place, now, fetcher });
    expect(calls).toBe(1);
    expect(totalsStore.getState().totals).toEqual(sample());
    expect(parseCopy(place.value, now())?.totals).toEqual(sample());
    await loadTotals({ live: true, place, now, fetcher });
    expect(calls).toBe(1);
  });

  it("reads the device's copy of today without a request, and asks again for one of yesterday", async () => {
    let calls = 0;
    const fetcher: TotalsFetch = async () => { calls += 1; return { status: 200, json: async () => sample() }; };
    await loadTotals({ live: true, place: memoryPlace(serializeCopy(sample(), now() - 60_000)), now, fetcher });
    expect(calls).toBe(0);
    expect(totalsStore.getState().totals).toEqual(sample());
    resetTotals();
    await loadTotals({ live: true, place: memoryPlace(serializeCopy(sample(), now() - TOTALS_MAX_AGE_MS - 1)), now, fetcher });
    expect(calls).toBe(1);
  });

  it("marks a failed request, leaves the store without totals and lets the next tap ask again", async () => {
    const place = memoryPlace();
    await loadTotals({ live: true, place, now, fetcher: answer(500, null) });
    expect(totalsStore.getState()).toEqual({ totals: null, at: null, status: "failed" });
    expect(place.value).toBeNull();
    await loadTotals({ live: true, place, now, fetcher: answer(200, sample()) });
    expect(totalsStore.getState().status).toBe("idle");
    expect(totalsStore.getState().totals).toEqual(sample());
  });

  it("sends one request for two taps at once", async () => {
    let calls = 0;
    const fetcher: TotalsFetch = async () => { calls += 1; return { status: 200, json: async () => sample() }; };
    await Promise.all([loadTotals({ live: true, place: memoryPlace(), now, fetcher }), loadTotals({ live: true, place: memoryPlace(), now, fetcher })]);
    expect(calls).toBe(1);
  });
});

describe("everyone's figure for a quest and a hero", () => {
  it("is the rate of all shared games, and 'Too few shared games' for a cell the document lacks", () => {
    expect(questFigure(sample(), "passage-through-mirkwood")).toEqual({ rate: 0.7, line: "All players 70%" });
    expect(heroFigure(sample(), "01001")).toEqual({ rate: 0.25, line: "All players 25%" });
    expect(questFigure(sample(), "the-hunt-for-gollum")).toEqual({ rate: null, line: "Too few shared games" });
    expect(heroFigure(sample(), "99999")).toEqual({ rate: null, line: "Too few shared games" });
  });
});
