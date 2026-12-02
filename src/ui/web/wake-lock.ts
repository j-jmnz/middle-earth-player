// Keep the screen awake in the web app (docs/architecture.md, Web app; docs/plans/pwa-iphone-ipad.md, Phase 3), by the Screen Wake Lock API: Safari has it, and a Home Screen app from iOS 18.4.
// A browser lets go of the lock whenever the page is hidden (another app, the lock button), so a hold takes it again when the page is shown. A browser without the API gets no Keep screen awake
// setting (`wakeLockOffered`; play/chrome/setting-row.canvaskit.tsx). No browser here: `LockHost` is the page, so a test runs the rest. Web app only: expo-keep-awake keeps the phone, the desktop and the browser dev build.

/** What a wake lock gives back: it can be released, and it says when the browser took it away. */
export type Sentinel = { release(): Promise<void>; addEventListener(type: "release", listener: () => void): void };

export type LockHost = {
  request(): Promise<Sentinel>;
  visible(): boolean;
  /** Calls `listener` each time the page is shown; returns the way to stop. */
  onShown(listener: () => void): () => void;
};

/** Holds the lock until the returned function is called; takes it again when the page is shown and the browser took it away. A request the browser refuses is left, and tried again at the next show. */
export function holdWakeLock(host: LockHost): () => void {
  let held = true;
  let sentinel: Sentinel | null = null;
  let asking = false;
  const take = () => {
    if (!held || asking || sentinel !== null || !host.visible()) return;
    asking = true;
    host
      .request()
      .then((got) => {
        asking = false;
        if (!held) {
          void got.release().catch(() => undefined);
          return;
        }
        sentinel = got;
        got.addEventListener("release", () => {
          if (sentinel === got) sentinel = null;
        });
      })
      .catch(() => {
        asking = false;
      });
  };
  const stopListening = host.onShown(take);
  take();
  return () => {
    if (!held) return;
    held = false;
    stopListening();
    const had = sentinel;
    sentinel = null;
    if (had) void had.release().catch(() => undefined);
  };
}

/** Whether the page can keep the screen awake. */
export function wakeLockAvailable(): boolean {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}

/** Whether this build draws Keep screen awake: every build but the web app's, and the web app's in a browser that has the API. */
export function wakeLockOffered(): boolean {
  return process.env.EXPO_PUBLIC_WEBAPP !== "1" || wakeLockAvailable();
}

/** The page's own lock. */
export function browserLockHost(): LockHost {
  return {
    request: () => navigator.wakeLock.request("screen") as unknown as Promise<Sentinel>,
    visible: () => document.visibilityState === "visible",
    onShown: (listener) => {
      const onChange = () => {
        if (document.visibilityState === "visible") listener();
      };
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
  };
}
