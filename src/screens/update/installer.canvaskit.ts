// The installer on the web and the desktop (docs/architecture.md, Updates for installed apps; metro.config.js serves this file in place of installer.ts on the web platform only). The web app's
// update is a newer service worker that has installed and waits (src/ui/web/worker-updates.ts): Update and join tells it to take over, and the page loads again at the same address, after
// the saves are in storage. The desktop app's is the shell's update folder (desktop/updates.ts): the page asks, the shell downloads and checks, and applying restarts the shell. A browser's
// dev build has neither, so `available` is false there.
import { desktopUpdates, parseDesktopUpdate, type DesktopUpdateState } from "../../ui/update/desktop-updates";
import { installStore, setInstall, START_INSTALL, type Installer } from "../../ui/update/install";
import { tableSettings } from "../../ui/table-settings";
import { applyWorkerUpdate, askWorkerNow, workerUpdates } from "../../ui/web/worker-updates";
import { flushRuns } from "../data/pending-runs";
import { webAppBuild } from "../nav/webapp";
import type { AppDatabases } from "../data/open-databases";
import { rememberReturn } from "./resume";

type UserDb = AppDatabases["user"];
let user: UserDb | null = null;

const serviceWorkers = (): boolean => typeof navigator !== "undefined" && "serviceWorker" in navigator;

/** How a desktop update's state reads in the store. */
export function fromDesktop(state: DesktopUpdateState): Partial<typeof START_INSTALL> {
  const found = state.phase === "ready" || state.phase === "downloading";
  return {
    inApp: state.enabled,
    phase: state.phase,
    update: found ? { engine: state.engine, protocol: state.protocol, ready: state.phase === "ready" } : null,
    version: state.version,
    asked: state.checkedAt !== null || state.phase !== "idle",
    answeredAt: state.checkedAt,
    progress: state.phase === "downloading" ? state.progress : null,
  };
}

// The web app: a waiting worker is a downloaded update. A check asks the browser for a newer worker and waits a short while for it to install.
const WORKER_WAIT_MS = 15_000;

async function checkWorker(): Promise<void> {
  if (workerUpdates.getState().waiting) return setInstall({ phase: "ready", update: { engine: null, protocol: null, ready: true }, asked: true });
  setInstall({ phase: "checking" });
  const asked = await askWorkerNow();
  if (!asked) return setInstall({ phase: "failed", asked: true });
  // A newer worker installs in the background: the store turns `ready` through the subscription below when it has. Until then, or after a wait with none, the answer is "none".
  await new Promise<void>((resolve) => {
    const stop = workerUpdates.subscribe((state) => {
      if (state.waiting) done();
    });
    const timer = setTimeout(done, WORKER_WAIT_MS);
    function done(): void {
      clearTimeout(timer);
      stop();
      resolve();
    }
    if (workerUpdates.getState().waiting) done();
  });
  if (workerUpdates.getState().waiting) setInstall({ phase: "ready", update: { engine: null, protocol: null, ready: true }, asked: true, answeredAt: Date.now() });
  // A page asked for no table's sake that finds nothing has not been told "no update exists": the worker may still install, so `asked` stays false.
  else setInstall({ phase: "none", update: null, asked: false, answeredAt: Date.now() });
}

async function checkDesktop(): Promise<void> {
  const shell = desktopUpdates();
  if (!shell) return;
  setInstall({ phase: "checking" });
  const state = parseDesktopUpdate(await shell.check().catch(() => null));
  if (state) setInstall(fromDesktop(state));
  else setInstall({ phase: "failed", asked: true });
}

export const installer: Installer = {
  available: () => (webAppBuild() ? serviceWorkers() : desktopUpdates() !== null),
  check: () => (webAppBuild() ? checkWorker() : checkDesktop()),
  apply: async (resume) => {
    if (installStore.getState().phase !== "ready") return;
    flushRuns();
    if (webAppBuild()) {
      // The page loads again at its own address, so the place needs no row; the reload waits for the saves' copy (worker-updates.ts).
      applyWorkerUpdate();
      return;
    }
    if (resume !== null && user !== null) rememberReturn(user, resume, Date.now());
    const done = await desktopUpdates()?.apply().catch(() => false);
    if (done !== true) setInstall({ phase: "failed" });
  },
};

/** Starts the installer: the store learns what this build can do, the desktop's state follows the shell, and a launch check runs on the desktop while Check for updates is on. Returns the stop. */
export function startInstaller(userDb: UserDb): () => void {
  user = userDb;
  const stops: (() => void)[] = [];
  if (webAppBuild()) {
    setInstall({ ...START_INSTALL, inApp: serviceWorkers() });
    // A waiting worker is a downloaded update, whoever asked for it.
    const follow = (waiting: boolean): void => {
      if (waiting) setInstall({ phase: "ready", update: { engine: null, protocol: null, ready: true }, asked: true });
    };
    follow(workerUpdates.getState().waiting);
    stops.push(workerUpdates.subscribe((state, previous) => (state.waiting !== previous.waiting ? follow(state.waiting) : undefined)));
  } else {
    const shell = desktopUpdates();
    if (shell) {
      setInstall({ ...START_INSTALL, inApp: true });
      void shell.state().then((raw) => {
        const state = parseDesktopUpdate(raw);
        if (state) setInstall(fromDesktop(state));
      }, () => undefined);
      stops.push(
        shell.onChanged((raw) => {
          const state = parseDesktopUpdate(raw);
          if (state) setInstall(fromDesktop(state));
        }),
      );
      const launch = setTimeout(() => {
        if (tableSettings.getState().settings.checkUpdates) void installer.check();
      }, 4000);
      stops.push(() => clearTimeout(launch));
      stops.push(
        tableSettings.subscribe((state, previous) => {
          if (state.settings.checkUpdates && !previous.settings.checkUpdates) void installer.check();
        }),
      );
    }
  }
  return () => {
    for (const stop of stops.splice(0)) stop();
    user = null;
  };
}
