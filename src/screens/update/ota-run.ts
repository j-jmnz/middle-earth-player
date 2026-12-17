// The phone's over-the-air update (docs/architecture.md, Updates for installed apps): ask the update server for a newer bundle of this build's runtime; on the player's tap, download it and
// restart on it. A check never downloads: expo-updates would load a downloaded update at the next start by itself, which the player did not tap. The rules over an `OtaHost` (expo-updates in the app, a double in a test); the store it fills is src/ui/update/install.ts. No request is made unless the host is enabled, which it is
// only in a build made with an update server's address (app.config.js), so an unset address means the whole feature is off. Nothing here sends anything about the player: expo-updates sends the
// runtime version, the platform and the id of the running update (PRIVACY.md, The update server).
import { installStore, setInstall, START_INSTALL } from "../../ui/update/install";
import type { FoundUpdate } from "../../ui/update/state";

/** What the run needs of expo-updates. */
export type OtaHost = {
  enabled: boolean;
  /** Asks the server; the manifest is given when an update is available. */
  check: () => Promise<{ available: boolean; manifest?: unknown }>;
  /** Downloads the update the last check found, on the player's tap only; `isNew` says whether it is a different update from the running one. */
  fetch: () => Promise<{ isNew: boolean; manifest?: unknown }>;
  /** Restarts the app on the downloaded update. */
  reload: () => Promise<void>;
};

const whole = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);

/** The engine and protocol an update's manifest names in its `extra.versions`; a number it lacks is null. */
export function foundOf(manifest: unknown, ready: boolean): FoundUpdate {
  const extra = manifest != null && typeof manifest === "object" ? (manifest as { extra?: unknown }).extra : undefined;
  const versions = extra != null && typeof extra === "object" ? (extra as { versions?: unknown }).versions : undefined;
  const record = versions != null && typeof versions === "object" ? (versions as Record<string, unknown>) : {};
  return { engine: whole(record.engine), protocol: whole(record.protocol), ready };
}

/** Starts the store for a host: whether the build takes updates in the app at all. */
export function startOta(host: OtaHost): void {
  installStore.setState({ ...START_INSTALL, inApp: host.enabled });
}

let running: Promise<void> | null = null;

/** Asks only. A found update leaves the phase `ready` (waiting for the player's tap) and nothing is downloaded. One run at a time: a second call waits for the first. Never throws; a failure leaves the phase `failed`. */
export function checkOta(host: OtaHost, now: () => number): Promise<void> {
  if (!host.enabled) return Promise.resolve();
  running ??= (async () => {
    setInstall({ phase: "checking" });
    try {
      const found = await host.check();
      if (!found.available) {
        setInstall({ phase: "none", update: null, asked: true, answeredAt: now() });
        return;
      }
      setInstall({ phase: "ready", update: foundOf(found.manifest, true), asked: true, answeredAt: now() });
    } catch {
      setInstall({ phase: "failed", asked: true });
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/**
 * Downloads the update the check found, writes the saves (`beforeRestart`: the queued runs, and the place the app returns to), then restarts the app on it. Nothing is downloaded or
 * installed unless an update was found, and a call is the player's tap: no code path calls it unasked. Returns false when nothing was found, the download brought nothing new or a step failed.
 */
export async function applyOta(host: OtaHost, beforeRestart: () => Promise<void> | void): Promise<boolean> {
  const state = installStore.getState();
  if (!host.enabled || state.phase !== "ready") return false;
  try {
    setInstall({ phase: "downloading" });
    const fetched = await host.fetch();
    if (!fetched.isNew) {
      setInstall({ phase: "none", update: null });
      return false;
    }
    await beforeRestart();
    await host.reload();
    return true;
  } catch {
    setInstall({ phase: "failed" });
    return false;
  }
}
