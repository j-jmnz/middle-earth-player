// The web app's picture queue runner (docs/architecture.md, Web app): it fetches pictures into the large-file cache a few at a time, with a short rest after each, so a download never makes
// the table or a screen slow. It models the phone's queue (images/queue.native.ts: a front and a back of the line, a few at once, a pump that waits while the app is in the background) with
// the browser's limits: it stops while the page is hidden or offline and goes on when the controller calls `resume`, and it stops for good (until the next request) when a write finds the disk full.
// Every request goes through `fetch`, so the service worker, when it controls the page, is the one that stores a picture it fetched (webapp/sw/fetch-handler.ts, `fromFiles`); the runner keeps the
// answer only when the cache still lacks it, so one fetch is one network request however the two meet. Pure over its deps, so runner.test.ts runs it with a fake cache.

/** How many pictures are fetched at once, and the rest after each one (ms): a few small fetches in flight leave the frames to the table. */
export const AT_ONCE = 3;
export const REST_MS = 40;

export type Job = { key: string; url: string };

export type CacheStore = { has(url: string): Promise<boolean>; put(url: string, response: Response): Promise<void>; delete(url: string): Promise<boolean> };

export type RunnerDeps = {
  fetch: (url: string) => Promise<Response>;
  cache: () => Promise<CacheStore>;
  wait: (ms: number) => Promise<void>;
  /** The page is visible and online: the runner starts no fetch while this is false. */
  ready: () => boolean;
  landed: (key: string) => void;
  failed: (key: string) => void;
  /** A write found no room: the queue is emptied. */
  noRoom: () => void;
  /** A picture is done and counted out of `load`: the controller reads `load` here, since `landed` runs while it still counts. */
  settled?: () => void;
};

export type Runner = {
  add(jobs: readonly Job[], front?: boolean): void;
  /** Takes the keys out of the line; a fetch already begun finishes and its picture is kept. */
  cancel(keys: ReadonlySet<string>): void;
  /**
   * A Remove: takes the keys out of the line and throws away what a fetch already begun brings, so a removed picture does not come back and is never counted as landed. It resolves when
   * those fetches are over (the service worker may have stored a picture one of them fetched; that copy is deleted here), so the caller deletes what the cache held after it.
   */
  discard(keys: ReadonlySet<string>): Promise<void>;
  /** Starts the loops again after a stop (online, visible). */
  resume(): void;
  /** How many are waiting or in flight. */
  load(): number;
};

/** A write that failed for want of room: the browser's QuotaExceededError (its name, or the code 22 some engines give). */
export function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const named = error as { name?: unknown; code?: unknown };
  return named.name === "QuotaExceededError" || named.code === 22;
}

export function createRunner(deps: RunnerDeps): Runner {
  const line: Job[] = [];
  const known = new Set<string>();
  // The fetches begun, by key, and the keys of them a Remove asked to throw away.
  const active = new Map<string, Promise<void>>();
  const discarded = new Set<string>();
  let loops = 0;
  let inFlight = 0;

  async function keep(job: Job): Promise<void> {
    const cache = await deps.cache();
    if (discarded.has(job.key)) return;
    if (await cache.has(job.url)) {
      deps.landed(job.key);
      return;
    }
    const response = await deps.fetch(job.url);
    if (response.status !== 200) {
      void response.body?.cancel();
      deps.failed(job.key);
      return;
    }
    // A Remove came while this was on the way: the picture is not kept, and a copy the worker stored meanwhile goes too.
    if (discarded.has(job.key)) {
      void response.body?.cancel();
      await cache.delete(job.url);
      return;
    }
    // The worker may have stored it already (it answers from the network and keeps the whole file): then this copy is dropped.
    if (await cache.has(job.url)) void response.body?.cancel();
    else await cache.put(job.url, response);
    if (discarded.has(job.key)) {
      await cache.delete(job.url);
      return;
    }
    deps.landed(job.key);
  }

  async function attempt(job: Job): Promise<void> {
    inFlight += 1;
    // A job put back after a failed fetch stays known, so its key is never in the line twice.
    let putBack = false;
    try {
      await keep(job);
    } catch (error: unknown) {
      if (isQuotaError(error)) {
        line.length = 0;
        known.clear();
        deps.noRoom();
      } else if (discarded.has(job.key)) {
        // Removed meanwhile: nothing to try again.
      } else if (deps.ready()) {
        // A request that failed while the page is online and visible is a failed picture, not a stop; offline, the job waits for resume.
        deps.failed(job.key);
      } else {
        line.unshift(job);
        putBack = true;
      }
    } finally {
      if (!putBack) known.delete(job.key);
      active.delete(job.key);
      discarded.delete(job.key);
      inFlight -= 1;
      deps.settled?.();
    }
  }

  function run(job: Job): Promise<void> {
    const work = attempt(job);
    active.set(job.key, work);
    return work;
  }

  async function loop(): Promise<void> {
    loops += 1;
    try {
      while (deps.ready()) {
        const job = line.shift();
        if (!job) break;
        await run(job);
        await deps.wait(REST_MS);
      }
    } finally {
      loops -= 1;
    }
  }

  function cancel(keys: ReadonlySet<string>): void {
    for (let at = line.length - 1; at >= 0; at -= 1) {
      const job = line[at];
      if (job && keys.has(job.key)) {
        line.splice(at, 1);
        known.delete(job.key);
      }
    }
  }

  function resume(): void {
    while (loops < AT_ONCE && line.length > 0 && deps.ready()) void loop();
  }

  return {
    add(jobs, front = false) {
      const fresh: Job[] = [];
      for (const job of jobs) {
        if (known.has(job.key)) continue;
        known.add(job.key);
        fresh.push(job);
      }
      if (front) line.unshift(...fresh);
      else line.push(...fresh);
      resume();
    },
    cancel,
    discard: async (keys) => {
      cancel(keys);
      const over: Promise<void>[] = [];
      for (const key of keys) {
        const work = active.get(key);
        if (!work) continue;
        discarded.add(key);
        over.push(work);
      }
      await Promise.all(over);
    },
    resume,
    load: () => line.length + inFlight,
  };
}
