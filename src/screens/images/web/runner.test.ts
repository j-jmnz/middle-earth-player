import { describe, expect, it } from "vitest";

import { buildFiles } from "./files";
import { AT_ONCE, createRunner, isQuotaError, type CacheStore, type Job, type RunnerDeps } from "./runner";

const jobs = (...keys: string[]): Job[] => keys.map((key) => ({ key, url: `/p/${key}.jpg` }));

function kit(overrides: Partial<RunnerDeps> = {}, held: string[] = []) {
  const stored = new Set(held.map((key) => `/p/${key}.jpg`));
  const fetched: string[] = [];
  const landed: string[] = [];
  const failed: string[] = [];
  const state = { ready: true, noRoom: 0, flight: 0, peak: 0 };
  const cache: CacheStore = {
    has: async (url) => stored.has(url),
    put: async (url) => {
      stored.add(url);
    },
    delete: async (url) => stored.delete(url),
  };
  const deps: RunnerDeps = {
    fetch: async (url) => {
      state.flight += 1;
      state.peak = Math.max(state.peak, state.flight);
      await Promise.resolve();
      state.flight -= 1;
      fetched.push(url);
      return new Response("x", { status: url.includes("bad") ? 404 : 200 });
    },
    cache: async () => cache,
    wait: () => Promise.resolve(),
    ready: () => state.ready,
    landed: (key) => landed.push(key),
    failed: (key) => failed.push(key),
    noRoom: () => {
      state.noRoom += 1;
    },
    ...overrides,
  };
  return { runner: createRunner(deps), stored, fetched, landed, failed, state };
}

const settle = async () => {
  for (let turn = 0; turn < 60; turn += 1) await Promise.resolve();
};

describe("the picture queue runner", () => {
  it("fetches each picture once into the cache and says it landed", async () => {
    const { runner, stored, fetched, landed } = kit();
    runner.add(jobs("a", "b", "a"));
    await settle();
    expect(fetched.sort()).toEqual(["/p/a.jpg", "/p/b.jpg"]);
    expect(landed.sort()).toEqual(["a", "b"]);
    expect([...stored].sort()).toEqual(["/p/a.jpg", "/p/b.jpg"]);
    expect(runner.load()).toBe(0);
  });

  it("reports the load after each picture is counted out, so the last one leaves it at zero", async () => {
    const loads: number[] = [];
    const holder: { runner?: ReturnType<typeof createRunner> } = {};
    const { runner } = kit({ settled: () => loads.push(holder.runner?.load() ?? -1) });
    holder.runner = runner;
    runner.add(jobs("a", "b"));
    await settle();
    expect(loads.at(-1)).toBe(0);
  });

  it("does not fetch what the cache holds", async () => {
    const { runner, fetched, landed } = kit({}, ["a"]);
    runner.add(jobs("a"));
    await settle();
    expect(fetched).toEqual([]);
    expect(landed).toEqual(["a"]);
  });

  it("keeps the worker's copy when it stored the picture while the page's fetch ran", async () => {
    const puts: string[] = [];
    let stored = false;
    const { runner, landed } = kit({
      cache: async () => ({ has: async () => stored, put: async (url) => void puts.push(url), delete: async () => false }),
      fetch: async () => {
        stored = true;
        return new Response("x");
      },
    });
    runner.add(jobs("a"));
    await settle();
    expect(puts).toEqual([]);
    expect(landed).toEqual(["a"]);
  });

  it("runs at most AT_ONCE fetches side by side", async () => {
    const { runner, state, landed } = kit();
    runner.add(jobs("a", "b", "c", "d", "e", "f", "g"));
    await settle();
    expect(state.peak).toBeLessThanOrEqual(AT_ONCE);
    expect(state.peak).toBeGreaterThan(1);
    expect(landed).toHaveLength(7);
  });

  it("puts a request for the front of the line ahead of the waiting ones", async () => {
    const { runner, fetched } = kit();
    runner.add(jobs("a", "b", "c", "d", "e"));
    runner.add(jobs("z"), true);
    await settle();
    expect(fetched.indexOf("/p/z.jpg")).toBeLessThan(fetched.indexOf("/p/e.jpg"));
  });

  it("counts a refused picture as failed and goes on", async () => {
    const { runner, failed, landed } = kit();
    runner.add(jobs("bad", "ok"));
    await settle();
    expect(failed).toEqual(["bad"]);
    expect(landed).toEqual(["ok"]);
  });

  it("starts nothing while the page is offline or hidden and goes on at resume", async () => {
    const { runner, fetched, state } = kit();
    state.ready = false;
    runner.add(jobs("a", "b"));
    await settle();
    expect(fetched).toEqual([]);
    expect(runner.load()).toBe(2);
    state.ready = true;
    runner.resume();
    await settle();
    expect(fetched).toHaveLength(2);
  });

  it("keeps a picture whose fetch failed because the network went, for resume", async () => {
    let online = true;
    let dropped = false;
    const { runner, landed, failed } = kit({
      ready: () => online,
      fetch: async () => {
        if (!dropped) {
          dropped = true;
          online = false;
          throw new TypeError("network");
        }
        return new Response("x");
      },
    });
    runner.add(jobs("a"));
    await settle();
    expect(failed).toEqual([]);
    expect(runner.load()).toBe(1);
    online = true;
    runner.resume();
    await settle();
    expect(landed).toEqual(["a"]);
  });

  it("stops and says so when a write finds no room, and empties the line", async () => {
    const { runner, state, landed } = kit({
      cache: async () => ({
        has: async () => false,
        put: async () => {
          throw new DOMException("full", "QuotaExceededError");
        },
        delete: async () => false,
      }),
    });
    runner.add(jobs("a", "b", "c", "d", "e", "f"));
    await settle();
    expect(state.noRoom).toBeGreaterThan(0);
    expect(landed).toEqual([]);
    expect(runner.load()).toBe(0);
  });

  it("takes cancelled keys out of the line", async () => {
    const { runner, state, fetched } = kit();
    state.ready = false;
    runner.add(jobs("a", "b", "c"));
    runner.cancel(new Set(["b"]));
    state.ready = true;
    runner.resume();
    await settle();
    expect(fetched.sort()).toEqual(["/p/a.jpg", "/p/c.jpg"]);
  });
});

describe("a job put back after a failed fetch", () => {
  it("stays known, so asking for its key again does not put it in the line twice", async () => {
    let online = true;
    const asked: string[] = [];
    let dropped = false;
    const { runner, landed } = kit({
      ready: () => online,
      fetch: async (url) => {
        if (!dropped) {
          dropped = true;
          online = false;
          throw new TypeError("network");
        }
        asked.push(url);
        return new Response("x");
      },
    });
    runner.add(jobs("a"));
    await settle();
    expect(runner.load()).toBe(1);
    runner.add(jobs("a"));
    expect(runner.load()).toBe(1);
    online = true;
    runner.resume();
    await settle();
    expect(asked).toEqual(["/p/a.jpg"]);
    expect(landed).toEqual(["a"]);
  });
});

describe("discard (a Remove against work in flight)", () => {
  it("does not keep, or count as landed, a picture whose fetch was on the way", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { runner, stored, landed } = kit({
      fetch: async () => {
        await gate;
        return new Response("x");
      },
    });
    runner.add(jobs("a"));
    await settle();
    const over = runner.discard(new Set(["a"]));
    release();
    await over;
    expect(stored.size).toBe(0);
    expect(landed).toEqual([]);
    expect(runner.load()).toBe(0);
  });

  it("deletes the copy the worker stored meanwhile", async () => {
    let stored = true;
    const deleted: string[] = [];
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { runner, landed } = kit({
      cache: async () => ({ has: async () => false, put: async () => undefined, delete: async (url) => (deleted.push(url), (stored = false), true) }),
      fetch: async () => {
        await gate;
        return new Response("x");
      },
    });
    runner.add(jobs("a"));
    await settle();
    const over = runner.discard(new Set(["a"]));
    release();
    await over;
    expect(deleted).toEqual(["/p/a.jpg"]);
    expect(stored).toBe(false);
    expect(landed).toEqual([]);
  });

  it("takes the keys out of the line too, and leaves other keys to land", async () => {
    const { runner, state, landed } = kit();
    state.ready = false;
    runner.add(jobs("a", "b"));
    await runner.discard(new Set(["a"]));
    state.ready = true;
    runner.resume();
    await settle();
    expect(landed).toEqual(["b"]);
  });
});

describe("isQuotaError", () => {
  it("knows the browser's full-disk error by name or code", () => {
    expect(isQuotaError(new DOMException("x", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError(new TypeError("x"))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
  });
});

describe("a fan-made picture in the queue", () => {
  const here = "ab".repeat(32);
  const gone = "cd".repeat(32);
  const files = buildFiles(
    {},
    () => null,
    { version: 1, kinds: { pictures: [{ folder: "fan-made/", origin: "alep", files: { [here]: 10, [gone]: 10 }, pictures: { "800001": [here, 420, 600], "800002": [gone, 420, 600] } }], music: [], booklets: [] } },
    "https://app.test",
  );

  it("is fetched at its hash path on the site's origin and kept under that URL, which names its key again; a picture the bucket no longer has fails and is not kept", async () => {
    const asked: string[] = [];
    const { runner, stored, landed, failed } = kit({
      fetch: async (url) => {
        asked.push(url);
        return new Response("x", { status: url.endsWith(gone) ? 404 : 200 });
      },
    });
    runner.add(["800001", "800002"].flatMap((key) => (files.urlOf(key) ? [{ key, url: files.urlOf(key) as string }] : [])));
    await settle();
    expect(asked.sort()).toEqual([`https://app.test/fan-made/${here}`, `https://app.test/fan-made/${gone}`]);
    expect(landed).toEqual(["800001"]);
    expect(failed).toEqual(["800002"]);
    expect([...stored]).toEqual([`https://app.test/fan-made/${here}`]);
    expect(files.keyOfUrl([...stored][0] ?? "")).toBe("800001");
  });
});
