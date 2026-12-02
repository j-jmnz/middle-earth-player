// The web app's picture queue and the page's own events (docs/architecture.md, Web app): the network and the page coming back start the loops again, and a picture the page could not load is drawn
// as its text until the network returns or the file lands. One call for the whole app asks the browser to keep the origin's storage.
import { markFailed, setOnline } from "./here";
import { session } from "./session";

/** Asks the browser to keep the origin's storage: pictures the player fetched are not dropped to make room. One call for the whole app (the saves are in the same origin). */
export async function askPersist(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // A browser that refuses keeps its own rules; the queue still checks the room before it downloads.
  }
}

/** Listens to the page's events for the session's runner. */
export function listenToPage(): void {
  const resume = () => session.runner?.resume();
  window.addEventListener("online", () => {
    setOnline(true);
    resume();
  });
  window.addEventListener("offline", () => setOnline(false));
  document.addEventListener("visibilitychange", resume);
  window.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      const key = session.files.keyOfUrl(target.currentSrc || target.src);
      if (key) markFailed(key);
    },
    true,
  );
}
