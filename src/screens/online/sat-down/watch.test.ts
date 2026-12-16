// The watcher's loop: when it asks, what it raises and how it stops.
import { describe, expect, it, vi } from "vitest";

import type { TableRow } from "../../account/answers";
import { SAT_POLL_MS, startSatWatch, type SatWatchDeps } from "./watch";

const open: TableRow = { code: "a".repeat(22), state: "open", isPublic: false, scenarioId: "passage-through-mirkwood", difficulty: "Normal", hostConnected: true, updatedAt: 1, mySeat: 0, other: null, shortCode: null };
const filled: TableRow = { ...open, state: "full", other: { seat: 1, publicId: "p".repeat(22), displayName: "Sam" } };

function kit(over: Partial<SatWatchDeps> = {}) {
  const timers: { run: () => void; ms: number; live: boolean }[] = [];
  let foreground: () => void = () => undefined;
  let looked: () => void = () => undefined;
  let rooms: TableRow[] | null = [open];
  let on = true;
  const raise = vi.fn();
  const list = vi.fn(async () => rooms);
  const deps: SatWatchDeps = {
    active: () => on,
    waiting: () => [open.code],
    list,
    looking: () => null,
    choice: () => true,
    raise,
    onLooking: (listener) => ((looked = listener), () => (looked = () => undefined)),
    onForeground: (listener) => ((foreground = listener), () => (foreground = () => undefined)),
    later: (run, ms) => {
      const timer = { run, ms, live: true };
      timers.push(timer);
      return () => (timer.live = false);
    },
    ...over,
  };
  return { deps, raise, list, timers, active: (value: boolean) => (on = value), set: (next: TableRow[] | null) => (rooms = next), front: () => foreground(), look: () => looked(), fire: () => timers.filter((timer) => timer.live).at(-1)?.run() };
}

const settle = async (): Promise<void> => {
  for (let index = 0; index < 5; index += 1) await Promise.resolve();
};

describe("the sat-down watcher", () => {
  it("asks at once, again after the poll time, and raises once when the free seat holds a player", async () => {
    const k = kit();
    const stop = startSatWatch(k.deps);
    await settle();
    expect(k.list).toHaveBeenCalledTimes(1);
    expect(k.timers.at(-1)?.ms).toBe(SAT_POLL_MS);
    k.set([filled]);
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    expect(k.raise).toHaveBeenCalledWith({ code: open.code, scenarioId: open.scenarioId, name: "Sam" });
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    stop();
  });

  it("asks nothing and schedules no tick while the app is behind, and looks again when it comes to the front", async () => {
    const k = kit();
    const stop = startSatWatch(k.deps);
    await settle();
    expect(k.list).toHaveBeenCalledTimes(1);
    k.active(false);
    k.fire();
    await settle();
    expect(k.list).toHaveBeenCalledTimes(1);
    expect(k.timers.filter((timer) => timer.live)).toHaveLength(0);
    k.active(true);
    k.front();
    await settle();
    expect(k.list).toHaveBeenCalledTimes(2);
    expect(k.timers.filter((timer) => timer.live)).toHaveLength(1);
    stop();
  });

  it("tells a player who sat down before the first look, from the device's own row, and only once", async () => {
    const k = kit();
    k.set([filled]);
    startSatWatch(k.deps);
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    k.fire();
    await settle();
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    // The table frees again, the host looks at its waiting room and leaves it, and the next player is told.
    k.set([open]);
    k.look();
    await settle();
    k.set([filled]);
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(2);
  });

  it("does not tell again when the app comes back to the front with the seat still taken, and never for a table that is dealt", async () => {
    const k = kit();
    k.set([filled]);
    startSatWatch(k.deps);
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    k.front();
    await settle();
    k.front();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    const dealt = kit();
    dealt.set([{ ...filled, state: "playing" }]);
    startSatWatch(dealt.deps);
    await settle();
    expect(dealt.raise).not.toHaveBeenCalled();
  });

  it("asks once to see which tables wait, then nothing while none waits or the player looks at the only one", async () => {
    const none = kit({ waiting: () => [] });
    none.set([]);
    startSatWatch(none.deps);
    await settle();
    expect(none.list).toHaveBeenCalledTimes(1);
    none.fire();
    await settle();
    expect(none.list).toHaveBeenCalledTimes(1);
    const looking = kit({ looking: () => open.code });
    startSatWatch(looking.deps);
    await settle();
    expect(looking.list).toHaveBeenCalledTimes(1);
    looking.fire();
    await settle();
    expect(looking.list).toHaveBeenCalledTimes(1);
  });

  it("tells nothing for a player the host saw sit down in the waiting room, and tells the next one after the host left", async () => {
    let at: string | null = open.code;
    const k = kit({ waiting: () => [], looking: () => at });
    startSatWatch(k.deps);
    await settle();
    k.set([filled]);
    k.fire();
    await settle();
    expect(k.raise).not.toHaveBeenCalled();
    at = null;
    k.set([open]);
    k.fire();
    await settle();
    k.set([filled]);
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
  });

  it("tells nothing for a table the player opened the waiting room of while the ask was on its way", async () => {
    let at: string | null = null;
    const k = kit({ looking: () => at });
    startSatWatch(k.deps);
    await settle();
    k.set([filled]);
    at = open.code;
    k.deps.list = vi.fn(async () => [filled]);
    k.fire();
    await settle();
    expect(k.raise).not.toHaveBeenCalled();
  });

  it("asks when the app comes to the front, keeps going after a failed ask and stops cleanly", async () => {
    const k = kit();
    const stop = startSatWatch(k.deps);
    await settle();
    k.set(null);
    k.front();
    await settle();
    expect(k.list).toHaveBeenCalledTimes(2);
    k.set([filled]);
    k.front();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    stop();
    expect(k.timers.every((timer) => !timer.live)).toBe(true);
    k.front();
    await settle();
    expect(k.list).toHaveBeenCalledTimes(3);
  });

  it("tells a public table and not a private one while the player has made no choice, and stops asking about the private one", async () => {
    const publicOpen: TableRow = { ...open, code: "b".repeat(22), isPublic: true };
    const publicFilled: TableRow = { ...publicOpen, state: "full", other: filled.other };
    const k = kit({ choice: () => null, waiting: () => [open.code, publicOpen.code] });
    k.set([open, publicOpen]);
    startSatWatch(k.deps);
    await settle();
    k.set([filled, publicFilled]);
    k.fire();
    await settle();
    expect(k.raise).toHaveBeenCalledTimes(1);
    expect(k.raise).toHaveBeenCalledWith({ code: publicOpen.code, scenarioId: open.scenarioId, name: "Sam" });
  });

  it("asks nothing more once only a private table waits and the player has made no choice", async () => {
    const k = kit({ choice: () => null });
    startSatWatch(k.deps);
    await settle();
    expect(k.list).toHaveBeenCalledTimes(1);
    k.fire();
    await settle();
    expect(k.list).toHaveBeenCalledTimes(1);
    expect(k.raise).not.toHaveBeenCalled();
  });
});
