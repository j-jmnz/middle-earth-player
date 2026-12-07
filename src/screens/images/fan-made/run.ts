// The fan-made download queue of the phone and the desktop app (docs/architecture.md, Fan-made pictures on the phone and the desktop): what is on the device, one run for each publisher that the player
// starts on the Storage page, and Remove. Nothing here starts by itself: a launch reads the folder and makes no request, and a run fetches only the files of a publisher with a set on in the Collection.
// A backend is the seam to the platform (the phone's file system, the desktop's main process); this file is pure over it, so run.test.ts runs it with a fake one.
import { createStore, type StoreApi } from "zustand/vanilla";

import type { FanMadeFile } from "./files";
import type { Failure } from "./keep";
import { NO_FILES, filesOf, staleOf, wantedOf, type Held } from "./plan";

export type Backend = {
  /** The whole files on the device, hash to size. Deletes every file a download left half-way. */
  held(): Promise<Held>;
  /** Downloads, checks and keeps one picture of at most `size` bytes (the list's size): null when it is kept, else why not. Never rejects, and never leaves a part file. */
  fetch(sha256: string, size: number): Promise<Failure | null>;
  remove(sha256: string): Promise<void>;
  /** Where a screen reads a kept picture from. */
  uri(sha256: string): string;
  /** The free bytes on the device, or null when the platform does not say. */
  free(): Promise<number | null>;
};

/** One publisher's download: running, set aside by the player (Resume goes on), or stopped by a failure, which the page says. */
export type PublisherRun = { running: boolean; paused: boolean; failure: Failure | null };

export type FanMadeState = {
  /** The folder was read. Until then the page shows no count. */
  scanned: boolean;
  held: Held;
  runs: Readonly<Record<string, PublisherRun>>;
};

export const IDLE: PublisherRun = { running: false, paused: false, failure: null };

/** A download that would leave less than this free is not started. */
export const ROOM_MARGIN = 64 * 1024 * 1024;
const AT_ONCE = 3;

export type FanMadeDeps = {
  files: readonly FanMadeFile[];
  backend: Backend;
  /** The publishers with a set on in the Collection. */
  publishersOn: () => ReadonlySet<string>;
  /** A picture arrived or was found: the screens draw it from `uri`. */
  show: (file: FanMadeFile, uri: string) => void;
  /** A picture left the device. */
  hide: (key: string) => void;
  /** A run ended by itself: with the failure that stopped it, or with null when its last file came. Not called for Pause, Remove or a publisher whose last set went off. The screens say it aloud. */
  ended?: (publisher: string, failure: Failure | null) => void;
};

export type FanMade = {
  store: StoreApi<FanMadeState>;
  /** Reads the folder, removes what the list no longer names and shows what is held. Makes no request. */
  scan(): Promise<void>;
  /** Starts, or resumes, a publisher's download; nothing for a publisher with no set on. It waits for the launch scan, and for a run that is ending (after Pause or a failure), so Resume and Download work at once. */
  start(publisher: string): Promise<void>;
  /** Sets a publisher's download aside; Resume is `start`. */
  pause(publisher: string): void;
  /** Stops the publishers whose sets went off (the Collection changed). */
  follow(): void;
  /** Deletes a publisher's files (every file, with no publisher), after its run has stopped. */
  remove(publisher: string | null): Promise<void>;
};

type Run = { stopped: boolean; failure: Failure | null; done: Promise<void> };

export function createFanMade(deps: FanMadeDeps): FanMade {
  const store = createStore<FanMadeState>()(() => ({ scanned: false, held: NO_FILES, runs: {} }));
  const working = new Map<string, Run>();
  let scanning: Promise<void> | null = null;
  const rowsOf = (sha256: string): FanMadeFile[] => deps.files.filter((file) => file.sha256 === sha256);

  const setRun = (publisher: string, change: Partial<PublisherRun>): void => {
    const runs = store.getState().runs;
    store.setState({ runs: { ...runs, [publisher]: { ...(runs[publisher] ?? IDLE), ...change } } });
  };
  const setHeld = (change: (held: Map<string, number>) => void): void => {
    const next = new Map(store.getState().held);
    change(next);
    store.setState({ held: next });
  };
  const dropFile = async (sha256: string): Promise<void> => {
    await deps.backend.remove(sha256);
    for (const file of rowsOf(sha256)) deps.hide(file.key);
    setHeld((held) => held.delete(sha256));
  };

  async function scanOnce(): Promise<void> {
    const held = await deps.backend.held();
    store.setState({ held, scanned: true });
    for (const sha256 of staleOf(deps.files, held)) await dropFile(sha256);
    for (const file of deps.files) {
      if (held.has(file.sha256)) deps.show(file, deps.backend.uri(file.sha256));
    }
  }

  function scan(): Promise<void> {
    if (scanning) return scanning;
    const reading = scanOnce().finally(() => {
      scanning = null;
    });
    scanning = reading;
    return reading;
  }

  // The folder has been read: a run or a Remove before that would work from an empty list and download what is held.
  async function scanned(): Promise<boolean> {
    if (!store.getState().scanned) await scan().catch(() => undefined);
    return store.getState().scanned;
  }

  // The first failure of a run ends it: the row stops downloading at once and says why.
  function stopWith(publisher: string, run: Run, failure: Failure): void {
    if (run.stopped) return;
    run.stopped = true;
    run.failure = failure;
    setRun(publisher, { failure, running: false });
  }

  // One worker: takes the next wanted file until the run is stopped, the publisher's last set goes off, a file fails or the queue is empty. The first failure stops the run and says why.
  async function worker(publisher: string, queue: FanMadeFile[], run: Run): Promise<void> {
    for (;;) {
      const file = queue.shift();
      if (!file || run.stopped) return;
      if (!deps.publishersOn().has(publisher)) {
        run.stopped = true;
        return;
      }
      const free = await deps.backend.free();
      if (free !== null && free < file.size + ROOM_MARGIN) {
        stopWith(publisher, run, "no-room");
        return;
      }
      const failure = await deps.backend.fetch(file.sha256, file.size);
      if (failure !== null) {
        stopWith(publisher, run, failure);
        return;
      }
      setHeld((held) => held.set(file.sha256, file.size));
      for (const each of rowsOf(file.sha256)) deps.show(each, deps.backend.uri(file.sha256));
    }
  }

  async function start(publisher: string): Promise<void> {
    if (!deps.publishersOn().has(publisher) || !(await scanned())) return;
    const ending = working.get(publisher);
    if (ending) {
      // A run that goes on is the one asked for; one that was stopped (Pause, a failure) is waited for.
      if (!ending.stopped) return;
      await ending.done;
      if (working.has(publisher) || !deps.publishersOn().has(publisher)) return;
    }
    const queue = wantedOf(deps.files, publisher, store.getState().held);
    setRun(publisher, { running: queue.length > 0, paused: false, failure: null });
    if (queue.length === 0) return;
    const run: Run = { stopped: false, failure: null, done: Promise.resolve() };
    run.done = Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, () => worker(publisher, queue, run))).then(() => {
      working.delete(publisher);
      setRun(publisher, { running: false });
      if (run.failure !== null || !run.stopped) deps.ended?.(publisher, run.failure);
    });
    working.set(publisher, run);
    await run.done;
  }

  function pause(publisher: string): void {
    const run = working.get(publisher);
    if (!run || run.stopped) return;
    run.stopped = true;
    setRun(publisher, { paused: true });
  }

  function follow(): void {
    for (const publisher of [...working.keys()]) {
      if (!deps.publishersOn().has(publisher)) {
        const run = working.get(publisher);
        if (run) run.stopped = true;
      }
    }
  }

  async function remove(publisher: string | null): Promise<void> {
    await scanned();
    const publishers = publisher === null ? [...working.keys()] : [publisher];
    for (const each of publishers) {
      const run = working.get(each);
      if (run) {
        run.stopped = true;
        await run.done;
      }
    }
    const held = store.getState().held;
    const doomed = publisher === null ? [...held.keys()] : filesOf(deps.files, publisher).filter((file) => held.has(file.sha256)).map((file) => file.sha256);
    for (const sha256 of doomed) await dropFile(sha256);
    for (const each of publisher === null ? Object.keys(store.getState().runs) : [publisher]) setRun(each, { ...IDLE });
  }

  return { store, scan, start, pause, follow, remove };
}
