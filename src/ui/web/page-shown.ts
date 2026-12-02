// The page coming back to the front, for the web app's two listeners (the update check, worker-updates.ts, and the wake lock, wake-lock.ts). One definition of the test.

/** Calls `listener` each time the page becomes visible; returns the way to stop. */
export function onPageShown(listener: () => void): () => void {
  const heard = (): void => {
    if (document.visibilityState === "visible") listener();
  };
  document.addEventListener("visibilitychange", heard);
  return () => document.removeEventListener("visibilitychange", heard);
}
