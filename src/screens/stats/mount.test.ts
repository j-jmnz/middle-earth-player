// Where the statistics module starts (mount.ts): nothing at all while the stats server is not live or in a development build (no listener, timer, request or record read), and when live: the count signal a
// few seconds after opening, the waiting games sent on leaving the foreground, the switch queueing and dropping games, and a stop that removes every listener and timer.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildUserDb } from "../../../accounts/user-db-kit";
import { DIFFICULTIES, HERO_CODES, SCENARIO_IDS } from "../../../stats/ids.generated";
import { waitingRuns } from "../data/run-reports";
import { startStats, type StatsMountOptions } from "./mount";
import { changeRecord, recordWritten, serializeRecord, statsStore, EMPTY_RECORD, type RecordPlace } from "./record";
import { signInStore } from "./signed-in";
import { REPORT_INTERVAL_MS, SIGNAL_DELAY_MS } from "./timing";

vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: "ios" } }));
vi.mock("../update/offer", () => ({ APP_VERSION: "1.0.0" }));
vi.mock("../nav/webapp", () => ({ webAppBuild: () => false }));

const first = (ids: ReadonlySet<string>): string => [...ids][0] ?? "";
const user = () => drizzle(new Database(Buffer.from(buildUserDb({ runs: [{ id: "a", scenarioId: first(SCENARIO_IDS), heroes: [[first(HERO_CODES)]], setup: { difficulty: DIFFICULTIES[0], modeCard: null, seats: [{ prebuilt: false }] }, play: { version: 3, heroesDestroyed: 0, destroyedAt: {} }, endedAt: Date.UTC(2026, 11, 14, 9) }] }))));

function states() {
  const listeners = new Set<(state: string) => void>();
  return { listeners, onState: (listener: (state: string) => void) => (listeners.add(listener), () => void listeners.delete(listener)), emit: (state: string) => listeners.forEach((listener) => listener(state)) };
}

function place(held: string | null = null): RecordPlace & { reads: number } {
  const out = { reads: 0, get: async () => (out.reads++, held), set: async (value: string) => void (held = value) };
  return out;
}

const NOW = Date.UTC(2026, 11, 14, 12);
let signed = false;
function options(over: StatsMountOptions = {}) {
  const source = states();
  const signal = vi.fn(async () => "ok" as const);
  const report = vi.fn(async () => "ok" as const);
  const kept = over.place ?? place(serializeRecord({ ...EMPTY_RECORD, shown: true }));
  const all: StatsMountOptions = { live: true, version: "1.0.0", place: kept, signedIn: async () => signed, onState: source.onState, now: () => NOW, send: { signal, report }, ...over };
  return { all, source, signal, report };
}

beforeEach(() => {
  vi.useFakeTimers();
  signed = false;
  statsStore.setState({ loaded: false, record: EMPTY_RECORD });
  signInStore.setState({ known: false, signedIn: false });
});
afterEach(() => vi.useRealTimers());

describe("while the stats server is not live, or in a development build", () => {
  it("adds no listener or timer, reads no record and sends nothing", async () => {
    for (const over of [{ live: false }, { version: "0.0.0" }]) {
      const { all, source, signal } = options(over);
      const kept = all.place as ReturnType<typeof place>;
      const stop = startStats(user(), all);
      await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS * 3);
      source.emit("background");
      await vi.advanceTimersByTimeAsync(10);
      expect(source.listeners.size).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      expect(kept.reads).toBe(0);
      expect(signal).not.toHaveBeenCalled();
      stop();
    }
  });

});

describe("with no seam", () => {
  it("follows the committed constant, which is live now that the stats server exists", async () => {
    const { all, source } = options();
    const { live: _live, ...rest } = all;
    const stop = startStats(user(), rest);
    expect(source.listeners.size).toBe(1);
    stop();
    expect(source.listeners.size).toBe(0);
  });
});

describe("while live", () => {
  it("sends the count signal a few seconds after opening, once, and remembers the day", async () => {
    const { all, signal } = options();
    const stop = startStats(user(), all);
    await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS - 1);
    expect(signal).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10);
    expect(signal).toHaveBeenCalledTimes(1);
    expect(statsStore.getState().record.lastDay).toBe("2026-12-14");
    await recordWritten();
    stop();
  });

  it("sends nothing on a signed-out device before the sheet was shown", async () => {
    const { all, signal } = options({ place: place(null) });
    const stop = startStats(user(), all);
    await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS + 10);
    expect(signal).not.toHaveBeenCalled();
    stop();
  });

  it("sends the signal from a signed-in device's first open, and no game", async () => {
    signed = true;
    const { all, signal, report } = options({ place: place(serializeRecord({ ...EMPTY_RECORD, reports: true })) });
    const db = user();
    const stop = startStats(db, all);
    await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS + 10);
    expect(signal).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
    expect(waitingRuns(db)).toEqual([]);
    stop();
  });

  it("queues the held games when the switch goes on, sends them on leaving, and drops them when it goes off", async () => {
    const { all, source, report } = options();
    const db = user();
    const stop = startStats(db, all);
    await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS + 10);
    expect(report).not.toHaveBeenCalled();
    changeRecord({ reports: true });
    await vi.advanceTimersByTimeAsync(10);
    expect(waitingRuns(db)).toEqual(["a"]);
    changeRecord({ reports: false });
    expect(waitingRuns(db)).toEqual([]);
    changeRecord({ reports: true });
    await vi.advanceTimersByTimeAsync(10);
    source.emit("background");
    await vi.advanceTimersByTimeAsync(10);
    // The flush at opening came first and is within the interval, so leaving waits.
    expect(report).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(0);
    stop();
  });

  it("flushes on leaving once the interval has passed", async () => {
    let at = NOW;
    const { all, source, report } = options({ now: () => at, place: place(serializeRecord({ ...EMPTY_RECORD, shown: true, reports: true })) });
    const db = user();
    const stop = startStats(db, all);
    await vi.advanceTimersByTimeAsync(SIGNAL_DELAY_MS + 10);
    // The opening's flush found nothing queued (the game ended before reports were on); queue it as a run written now would be.
    changeRecord({ reports: false });
    changeRecord({ reports: true });
    await vi.advanceTimersByTimeAsync(10);
    at += REPORT_INTERVAL_MS;
    source.emit("background");
    // The row's hash is a real digest (crypto.subtle), which no fake timer advances: wait for the send.
    await vi.waitFor(() => expect(report).toHaveBeenCalledTimes(1));
    stop();
  });

  it("removes every listener and timer on stop", async () => {
    const { all, source } = options();
    const stop = startStats(user(), all);
    await vi.advanceTimersByTimeAsync(1);
    expect(source.listeners.size).toBe(1);
    stop();
    expect(source.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
