import { describe, expect, it } from "vitest";

import { idleStore, type IdleClock } from "./idle.ts";

// A clock the test moves: timers run in order as the time passes them.
function fakeClock(): IdleClock & { pass: (ms: number) => void; timers: () => number } {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  return {
    now: () => now,
    set(run, ms) {
      timers.set(next, { at: now + ms, run });
      return next++;
    },
    clear: (handle) => void timers.delete(handle as number),
    pass(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].run();
      }
      now = end;
    },
    timers: () => timers.size,
  };
}

describe("the fog's idle store", () => {
  it("turns idle after the time with no note, and tells its readers once", () => {
    const clock = fakeClock();
    const store = idleStore(clock, 1000);
    let told = 0;
    store.subscribe(() => told++);
    clock.pass(999);
    expect(store.idle()).toBe(false);
    clock.pass(1);
    expect(store.idle()).toBe(true);
    expect(told).toBe(1);
    clock.pass(5000);
    expect(told).toBe(1);
    expect(clock.timers()).toBe(0);
  });

  it("counts from the last note, with one timer however many notes", () => {
    const clock = fakeClock();
    const store = idleStore(clock, 1000);
    store.subscribe(() => undefined);
    for (let step = 0; step < 8; step++) {
      clock.pass(300);
      store.note();
      expect(clock.timers()).toBe(1);
    }
    clock.pass(999);
    expect(store.idle()).toBe(false);
    clock.pass(1);
    expect(store.idle()).toBe(true);
  });

  it("wakes on a note and counts again", () => {
    const clock = fakeClock();
    const store = idleStore(clock, 1000);
    let told = 0;
    store.subscribe(() => told++);
    clock.pass(1000);
    store.note();
    expect(store.idle()).toBe(false);
    expect(told).toBe(2);
    clock.pass(1000);
    expect(store.idle()).toBe(true);
  });

  it("runs no timer with no reader, and starts the count when one comes", () => {
    const clock = fakeClock();
    const store = idleStore(clock, 1000);
    expect(clock.timers()).toBe(0);
    const stop = store.subscribe(() => undefined);
    stop();
    expect(clock.timers()).toBe(0);
    clock.pass(5000);
    store.subscribe(() => undefined);
    expect(store.idle()).toBe(false);
    clock.pass(1000);
    expect(store.idle()).toBe(true);
  });
});
