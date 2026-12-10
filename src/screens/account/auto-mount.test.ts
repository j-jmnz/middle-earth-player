// Where the automatic upload starts (auto-mount.ts): one listener on the phone and the desktop app that runs on leaving the foreground only, one timer in the web app, nothing at the start,
// and a stop that removes it.
import { afterEach, describe, expect, it, vi } from "vitest";

import { pendingRuns, queueRun } from "../data/pending-runs";
import { startAutoUpload, WEB_UPLOAD_DELAY_MS } from "./auto-mount";

vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));

type Db = Parameters<typeof startAutoUpload>[0];
const db = {} as Db;

afterEach(() => vi.useRealTimers());

function states() {
  const listeners = new Set<(state: string) => void>();
  return { listeners, onState: (listener: (state: string) => void) => (listeners.add(listener), () => void listeners.delete(listener)), emit: (state: string) => listeners.forEach((listener) => listener(state)) };
}

describe("on a phone or the desktop app", () => {
  it("runs nothing at the start and on coming back, and once on leaving, after the queued runs are written", async () => {
    const source = states();
    const run = vi.fn(async () => undefined);
    const stop = startAutoUpload(db, { onState: source.onState, run, isWebApp: false, live: true });
    expect(run).not.toHaveBeenCalled();
    source.emit("active");
    source.emit("inactive");
    expect(run).not.toHaveBeenCalled();
    let written = false;
    queueRun(() => {
      written = true;
    });
    source.emit("background");
    expect(written).toBe(true);
    expect(pendingRuns()).toBe(0);
    expect(run).toHaveBeenCalledTimes(1);
    stop();
    expect(source.listeners.size).toBe(0);
  });

  it("runs one upload at a time, and again after one ends or fails", async () => {
    const source = states();
    let finish: () => void = () => undefined;
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    startAutoUpload(db, { onState: source.onState, run, isWebApp: false, live: true });
    source.emit("background");
    source.emit("background");
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await Promise.resolve();
    await Promise.resolve();
    source.emit("background");
    expect(run).toHaveBeenCalledTimes(2);
    run.mockRejectedValueOnce(new Error("x"));
    finish();
    await Promise.resolve();
    await Promise.resolve();
    source.emit("background");
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("can start again after a stop", () => {
    const source = states();
    const run = vi.fn(async () => undefined);
    startAutoUpload(db, { onState: source.onState, run, isWebApp: false, live: true })();
    startAutoUpload(db, { onState: source.onState, run, isWebApp: false, live: true });
    expect(source.listeners.size).toBe(1);
  });
});

describe("in the web app", () => {
  it("runs once a few seconds after the app opens, never on leaving, and a stop cancels it", () => {
    vi.useFakeTimers();
    const source = states();
    const run = vi.fn(async () => undefined);
    const stop = startAutoUpload(db, { onState: source.onState, run, isWebApp: true, live: true });
    expect(source.listeners.size).toBe(0);
    vi.advanceTimersByTime(WEB_UPLOAD_DELAY_MS - 1);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    const second = vi.fn(async () => undefined);
    startAutoUpload(db, { run: second, isWebApp: true, live: true })();
    vi.advanceTimersByTime(WEB_UPLOAD_DELAY_MS * 2);
    expect(second).not.toHaveBeenCalled();
    stop();
  });
});

describe("while the account server is not live", () => {
  it("adds no listener and no timer in any build, and runs nothing", () => {
    vi.useFakeTimers();
    for (const isWebApp of [false, true]) {
      const source = states();
      const run = vi.fn(async () => undefined);
      const stop = startAutoUpload(db, { onState: source.onState, run, isWebApp, live: false });
      expect(source.listeners.size).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      source.emit("background");
      vi.advanceTimersByTime(WEB_UPLOAD_DELAY_MS * 4);
      expect(run).not.toHaveBeenCalled();
      stop();
    }
  });
});
