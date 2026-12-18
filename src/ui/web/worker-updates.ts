// The web app's page and its service worker (docs/architecture.md, Web app; docs/design-system.md, Update ribbon). The page registers the worker after its first paint and asks
// it for a newer build now and then. A newer worker installs in the background and waits (it never takes over by itself): the page then offers it through the update
// ribbon, Reload tells the waiting worker to take over, and the page reloads when its controller changes, so it never runs old code on files of a new build. A page whose
// controller changes without its own Reload (another window took the update) reloads at once, or, with a game on screen, at the first moment none is. Pure but for the store
// and the browser it is handed (`WorkerHost`), so a test reads every rule. Only the web app's build calls it (src/screens/update/ribbon.canvaskit.tsx).
import { createStore } from "zustand/vanilla";

import { SKIP_WAITING_MESSAGE, WORKER_FILE } from "./offline-cache";
import { onPageShown } from "./page-shown";

/** How long after the page starts the worker is registered: its install fetches the whole shell, which must not compete with the first screen. */
export const REGISTER_DELAY_MS = 3000;
/** How often an open page asks for a newer worker; the browser also asks on each navigation, and the page asks again when it comes back to the front. */
export const UPDATE_EVERY_MS = 60 * 60 * 1000;
/** The longest a reload waits for the saves' copy to reach storage; a copy that is stuck must not keep the page from the new version for ever. */
export const SAVE_WAIT_MS = 3000;

/** The part of a ServiceWorker the page uses. */
export type WorkerLike = {
  state: string;
  postMessage(message: unknown): void;
  addEventListener(type: "statechange", listener: () => void): void;
  removeEventListener(type: "statechange", listener: () => void): void;
};

export type RegistrationLike = {
  installing: WorkerLike | null;
  waiting: WorkerLike | null;
  update(): Promise<unknown>;
  addEventListener(type: "updatefound", listener: () => void): void;
  removeEventListener(type: "updatefound", listener: () => void): void;
};

/** The part of `navigator.serviceWorker` the page uses. */
export type ContainerLike = {
  controller: unknown;
  register(url: string, options: { scope: string; updateViaCache: "none" }): Promise<RegistrationLike>;
  addEventListener(type: "controllerchange", listener: () => void): void;
  removeEventListener(type: "controllerchange", listener: () => void): void;
};

/** What the page gives the module: `navigator.serviceWorker` (absent in a browser without service workers), the reload, a promise that the saves written so far are in storage, and a call for the page coming back to the front. */
export type WorkerHost = {
  workers: ContainerLike | undefined;
  reload(): void;
  /** Resolves once everything written so far is in storage (src/screens/data/web/saved.ts); a reload waits for it. */
  saved(): Promise<void>;
  onVisible(listener: () => void): () => void;
};

export type WorkerUpdateState = {
  /** A newer worker has installed and waits. */
  waiting: boolean;
  /** The player closed the ribbon for this run. */
  closed: boolean;
  /** A game is on screen: the page does not reload under it. */
  gameOnScreen: boolean;
};

export const workerUpdates = createStore<WorkerUpdateState>()(() => ({ waiting: false, closed: false, gameOnScreen: false }));

/** The offer the ribbon shows while a newer worker waits (src/ui/update/offer.ts compares offers by text; this is not a version). */
export const WORKER_OFFER = "web-update";

export function setGameOnScreen(on: boolean): void {
  if (workerUpdates.getState().gameOnScreen !== on) workerUpdates.setState({ gameOnScreen: on });
}

/** Closes the ribbon until the page is opened again; the update itself still applies when the app is closed and opened. */
export function closeWorkerOffer(): void {
  workerUpdates.setState({ closed: true });
}

// The running session: the waiting worker to tell, and whether the player pressed Reload.
let waitingWorker: WorkerLike | null = null;
let requested = false;
// The registration the page asks for a newer worker, for Check now and the update sheet.
let registered: RegistrationLike | null = null;

/**
 * Reload: tells the waiting worker to take over. The page reloads when its controller changes. The player's tap is the consent a game on screen needs: a Reload that was
 * pressed reloads at once, after the saves are in storage (a reload that no one asked for still waits for the game to leave the screen).
 */
export function applyWorkerUpdate(): void {
  requested = true;
  waitingWorker?.postMessage({ type: SKIP_WAITING_MESSAGE });
}

/** Asks the browser for a newer worker now (Check now, the update sheet). Resolves when the ask is answered; a newer worker then installs and `waiting` turns true. False when no worker is registered. */
export async function askWorkerNow(): Promise<boolean> {
  if (!registered) return false;
  try {
    await registered.update();
    return true;
  } catch {
    return false;
  }
}

// A request that fails (offline) is no event: the next one asks again.
function quietly(work: Promise<unknown>): void {
  work.then(undefined, () => undefined);
}

/**
 * Registers the worker after REGISTER_DELAY_MS and watches it; returns the stop, which cancels every timer and listener (a page under React Activity runs this again on show).
 * A browser without service workers does nothing.
 */
export function startWorkerUpdates(host: WorkerHost, warn: (message: string) => void): () => void {
  const { workers } = host;
  if (!workers) return () => undefined;
  const hadController = workers.controller != null;
  let stopped = false;
  let reloading = false;
  let reloadWhenFree = false;
  const cleanups: (() => void)[] = [];

  // The saves live in memory and are copied to storage a moment after each write, so the reload waits for the copy, for at most SAVE_WAIT_MS.
  const reload = (): void => {
    if (reloading) return;
    reloading = true;
    let waited: ReturnType<typeof setTimeout> | undefined;
    const bound = new Promise<void>((resolve) => {
      waited = setTimeout(resolve, SAVE_WAIT_MS);
    });
    void Promise.race([host.saved().catch(() => undefined), bound]).then(() => {
      clearTimeout(waited);
      host.reload();
    });
  };

  const onControllerChange = (): void => {
    // The first worker claiming a page that had none is not an update; a Reload the player pressed is, whatever the page had.
    if (!hadController && !requested) return;
    if (workerUpdates.getState().gameOnScreen && !requested) reloadWhenFree = true;
    else reload();
  };
  workers.addEventListener("controllerchange", onControllerChange);
  cleanups.push(() => workers.removeEventListener("controllerchange", onControllerChange));

  const unsubscribe = workerUpdates.subscribe((state, previous) => {
    if (reloadWhenFree && previous.gameOnScreen && !state.gameOnScreen) reload();
  });
  cleanups.push(unsubscribe);

  // A worker that has installed while another controls the page is an update: it waits.
  const track = (worker: WorkerLike): void => {
    const check = (): void => {
      if (stopped || worker.state !== "installed" || workers.controller == null) return;
      waitingWorker = worker;
      workerUpdates.setState({ waiting: true });
    };
    worker.addEventListener("statechange", check);
    cleanups.push(() => worker.removeEventListener("statechange", check));
    check();
  };

  const timer = setTimeout(() => {
    workers.register(`/${WORKER_FILE}`, { scope: "/", updateViaCache: "none" }).then(
      (registration) => {
        if (stopped) return;
        registered = registration;
        if (registration.waiting) track(registration.waiting);
        if (registration.installing) track(registration.installing);
        const found = (): void => {
          if (registration.installing) track(registration.installing);
        };
        registration.addEventListener("updatefound", found);
        cleanups.push(() => registration.removeEventListener("updatefound", found));
        const ask = (): void => quietly(registration.update());
        cleanups.push(host.onVisible(ask));
        const every = setInterval(ask, UPDATE_EVERY_MS);
        cleanups.push(() => clearInterval(every));
      },
      (error: unknown) => warn(`The service worker did not register (${error instanceof Error ? error.message : "unknown error"}); the app needs the network`),
    );
  }, REGISTER_DELAY_MS);
  cleanups.push(() => clearTimeout(timer));

  return () => {
    stopped = true;
    registered = null;
    for (const cleanup of cleanups.splice(0)) cleanup();
  };
}

/** The browser's own host: `navigator.serviceWorker`, its reload, the page returning to the front, and `saved` (the web app's copy of the saves to storage, which the caller owns). */
export function browserHost(saved: () => Promise<void>): WorkerHost {
  return {
    workers: typeof navigator !== "undefined" && "serviceWorker" in navigator ? (navigator.serviceWorker as unknown as ContainerLike) : undefined,
    reload: () => window.location.reload(),
    saved,
    onVisible: onPageShown,
  };
}

/** Back to a clean session, for a test. */
export function resetWorkerUpdates(): void {
  waitingWorker = null;
  requested = false;
  registered = null;
  workerUpdates.setState({ waiting: false, closed: false, gameOnScreen: false });
}
