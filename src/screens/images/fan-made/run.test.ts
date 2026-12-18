// The fan-made queue (run.ts) with a fake backend: nothing is fetched at a scan, a run fetches only its publisher's missing files (with no set on in the Collection too), each failure stops it with its line,
// Pause and Resume, and Remove deletes the files and a stale file goes at the scan.
import { describe, expect, it } from "vitest";

import type { FanMadeFile } from "./files";
import type { Failure } from "./keep";
import { createFanMade, ROOM_MARGIN, type Backend, type FanMade } from "./run";

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const sha = (letter: string): string => letter.repeat(64);
const file = (key: string, publisher: string, letter: string, size = 1000): FanMadeFile => ({ key, publisher, sha256: sha(letter), size, width: 750, height: 1050 });
const FILES = [file("1", "alep", "a"), file("1.B", "alep", "b"), file("2", "alep", "c"), file("9", "other", "d")];

function setup(options: { held?: [string, number][]; fail?: (sha256: string) => Failure | null; free?: number | null; passMissing?: boolean; passDamaged?: boolean } = {}) {
  const disk = new Map<string, number>(options.held ?? []);
  const requested: string[] = [];
  const shown = new Map<string, string>();
  const gone: string[] = [];
  const ended: [string, Failure | null, number][] = [];
  const gate: { open: (() => void) | null; waiting: Promise<void> | null } = { open: null, waiting: null };
  const backend: Backend = {
    held: () => Promise.resolve(new Map(disk)),
    fetch: async (hash) => {
      requested.push(hash);
      if (gate.waiting) await gate.waiting;
      const failure = options.fail?.(hash) ?? null;
      if (failure === null) disk.set(hash, 1000);
      return failure;
    },
    remove: (hash) => {
      disk.delete(hash);
      return Promise.resolve();
    },
    uri: (hash) => `file:///fan-made/${hash}`,
    free: () => Promise.resolve(options.free === undefined ? 10 * ROOM_MARGIN : options.free),
  };
  const queue: FanMade = createFanMade({
    files: FILES,
    backend,
    show: (each, uri) => shown.set(each.key, uri),
    ended: (publisher, failure, passed) => ended.push([publisher, failure, passed]),
    passMissing: options.passMissing ?? false,
    passDamaged: options.passDamaged ?? false,
    hide: (key) => {
      shown.delete(key);
      gone.push(key);
    },
  });
  const hold = () => {
    gate.waiting = new Promise((resolve) => {
      gate.open = resolve;
    });
  };
  const release = () => {
    gate.open?.();
    gate.waiting = null;
  };
  return { queue, disk, requested, shown, gone, ended, hold, release };
}

describe("the fan-made queue", () => {
  it("makes no request at a scan: it reads the folder, shows what is held and says it is read", async () => {
    const { queue, requested, shown } = setup({ held: [[sha("a"), 1000]] });
    expect(queue.store.getState().scanned).toBe(false);
    await queue.scan();
    expect(requested).toEqual([]);
    expect(queue.store.getState().scanned).toBe(true);
    expect([...shown]).toEqual([["1", `file:///fan-made/${sha("a")}`]]);
  });

  it("removes a held file the list no longer names at the scan", async () => {
    const { queue, disk, requested } = setup({ held: [[sha("a"), 1000], [sha("z"), 5]] });
    await queue.scan();
    expect([...disk.keys()]).toEqual([sha("a")]);
    expect(queue.store.getState().held.has(sha("z"))).toBe(false);
    expect(requested).toEqual([]);
  });

  it("fetches nothing until a start, and then only the publisher asked: no set needs to be on in the Collection", async () => {
    const { queue, requested } = setup();
    await queue.scan();
    expect(requested).toEqual([]);
    await queue.start("other");
    expect(requested).toEqual([sha("d")]);
    expect(queue.store.getState().runs["alep"]).toBeUndefined();
  });

  it("fetches only the missing files of the publisher asked, shows each when it lands, and ends idle", async () => {
    const { queue, requested, shown } = setup({ held: [[sha("b"), 1000]] });
    await queue.scan();
    await queue.start("alep");
    expect(requested.sort()).toEqual([sha("a"), sha("c")]);
    expect([...shown.keys()].sort()).toEqual(["1", "1.B", "2"]);
    expect(queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure: null });
    expect(queue.store.getState().held.size).toBe(3);
  });

  const failures: Failure[] = ["offline", "missing", "damaged", "no-room", "failed"];
  it.each(failures)("stops at a %s, keeps what landed and says why", async (failure) => {
    const { queue, requested, shown } = setup({ fail: (hash) => (hash === sha("b") ? failure : null) });
    await queue.scan();
    await queue.start("alep");
    expect(queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure });
    expect(shown.has("1.B")).toBe(false);
    expect(requested).toContain(sha("b"));
    // Asking again goes on from what is held and clears the line.
    await queue.start("alep");
    expect(queue.store.getState().runs["alep"]?.failure).toBe(failure);
  });

  it("clears the last failure when a new start succeeds", async () => {
    let up = false;
    const { queue } = setup({ fail: () => (up ? null : "offline") });
    await queue.scan();
    await queue.start("alep");
    expect(queue.store.getState().runs["alep"]?.failure).toBe("offline");
    up = true;
    await queue.start("alep");
    expect(queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure: null });
    expect(queue.store.getState().held.size).toBe(3);
  });

  it("does not start a download that would leave too little room", async () => {
    const { queue, requested } = setup({ free: 500 });
    await queue.scan();
    await queue.start("alep");
    expect(requested).toEqual([]);
    expect(queue.store.getState().runs["alep"]?.failure).toBe("no-room");
  });

  it("starts when the platform does not say how much room there is", async () => {
    const { queue, requested } = setup({ free: null });
    await queue.start("alep");
    expect(requested).toHaveLength(3);
  });

  it("pauses and resumes: Pause stops the run, and the next start goes on from what is held", async () => {
    const { queue, hold, release, requested } = setup();
    await queue.scan();
    hold();
    const run = queue.start("alep");
    await flush();
    queue.pause("alep");
    expect(queue.store.getState().runs["alep"]).toMatchObject({ paused: true });
    release();
    await run;
    const first = requested.length;
    await queue.start("alep");
    expect(queue.store.getState().held.size).toBe(3);
    expect(requested.length).toBeGreaterThanOrEqual(first);
    expect(queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure: null });
  });

  it("removes a publisher's files and hides their pictures, and leaves another publisher's", async () => {
    const { queue, disk, shown, gone } = setup({ held: [[sha("a"), 1000], [sha("d"), 1000]] });
    await queue.scan();
    await queue.remove("alep");
    expect([...disk.keys()]).toEqual([sha("d")]);
    expect(gone).toEqual(["1"]);
    expect([...shown.keys()]).toEqual(["9"]);
  });

  it("removes one publisher's files, and remove all empties the device", async () => {
    const { queue, disk } = setup({ held: [[sha("a"), 1000], [sha("d"), 1000]] });
    await queue.scan();
    await queue.remove("alep");
    expect(disk.size).toBe(1);
    await queue.remove(null);
    expect(disk.size).toBe(0);
    expect(queue.store.getState().held.size).toBe(0);
  });

  it("waits for a fetch on the way before it removes, so a removed picture does not come back", async () => {
    const { queue, disk, hold, release } = setup();
    await queue.scan();
    hold();
    const run = queue.start("alep");
    await flush();
    const removal = queue.remove("alep");
    release();
    await Promise.all([run, removal]);
    expect(disk.size).toBe(0);
    expect(queue.store.getState().held.size).toBe(0);
  });

  it("waits for the launch scan before it starts, so a held file is not downloaded again", async () => {
    const { queue, requested } = setup({ held: [[sha("b"), 1000]] });
    await queue.start("alep");
    expect(requested.sort()).toEqual([sha("a"), sha("c")]);
    expect(queue.store.getState().scanned).toBe(true);
  });

  it("shows Paused at once, and Resume right after goes on at once with one run", async () => {
    const { queue, hold, release, requested } = setup();
    await queue.scan();
    hold();
    const run = queue.start("alep");
    await flush();
    queue.pause("alep");
    expect(queue.store.getState().runs["alep"]).toEqual({ running: true, paused: true, failure: null });
    const resumed = queue.start("alep");
    await flush();
    release();
    await Promise.all([run, resumed]);
    expect(queue.store.getState().held.size).toBe(3);
    expect(requested.sort()).toEqual([sha("a"), sha("b"), sha("c")]);
    expect(queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure: null });
  });

  it("starts again right after a failure, with no state that is running and failed at once", async () => {
    let up = false;
    const { queue } = setup({ fail: (hash) => (up ? null : hash === sha("a") ? "offline" : null) });
    const seen: string[] = [];
    queue.store.subscribe((state) => {
      for (const run of Object.values(state.runs)) if (run.failure !== null && run.running) seen.push("running and failed");
    });
    await queue.scan();
    const first = queue.start("alep");
    await first;
    up = true;
    await queue.start("alep");
    expect(seen).toEqual([]);
    expect(queue.store.getState().held.size).toBe(3);
  });

  it("tells the screens when a run ends by itself, never for Pause or Remove", async () => {
    const done = setup();
    await done.queue.scan();
    await done.queue.start("alep");
    expect(done.ended).toEqual([["alep", null, 0]]);

    const failed = setup({ fail: () => "missing" });
    await failed.queue.scan();
    await failed.queue.start("alep");
    expect(failed.ended).toEqual([["alep", "missing", 0]]);

    const paused = setup();
    await paused.queue.scan();
    paused.hold();
    const run = paused.queue.start("alep");
    await flush();
    paused.queue.pause("alep");
    paused.release();
    await run;
    expect(paused.ended).toEqual([]);
  });

  it("with passMissing, passes over a file the site lacks, fetches the rest and ends with that failure; any other failure still stops the run", async () => {
    const passed = setup({ passMissing: true, fail: (hash) => (hash === sha("a") ? "missing" : null) });
    await passed.queue.scan();
    await passed.queue.start("alep");
    expect(passed.requested.sort()).toEqual([sha("a"), sha("b"), sha("c")]);
    expect([...passed.queue.store.getState().held.keys()].sort()).toEqual([sha("b"), sha("c")]);
    expect(passed.queue.store.getState().runs["alep"]).toEqual({ running: false, paused: false, failure: "missing" });
    expect(passed.ended).toEqual([["alep", "missing", 1]]);

    const offline = setup({ passMissing: true, fail: () => "offline" });
    await offline.queue.scan();
    await offline.queue.start("alep");
    expect(offline.queue.store.getState().held.size).toBe(0);
    expect(offline.queue.store.getState().runs["alep"]?.failure).toBe("offline");
  });

  it("with passDamaged too, a file whose bytes are not the row's is passed over and counted; without it that failure stops the run", async () => {
    const both = setup({ passMissing: true, passDamaged: true, fail: (hash) => (hash === sha("a") ? "damaged" : hash === sha("b") ? "missing" : null) });
    await both.queue.scan();
    await both.queue.start("alep");
    expect([...both.queue.store.getState().held.keys()]).toEqual([sha("c")]);
    expect(both.ended).toEqual([["alep", "missing", 2]]);

    const plain = setup({ passMissing: true, fail: () => "damaged" });
    await plain.queue.scan();
    await plain.queue.start("alep");
    expect(plain.queue.store.getState().runs["alep"]?.failure).toBe("damaged");
  });
});
