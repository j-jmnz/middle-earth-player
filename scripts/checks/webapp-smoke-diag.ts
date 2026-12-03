// TEMPORARY: what the page's storage and worker calls reject with, and when a page goes away, so the smoke can say which call raised a page error ("Context is stopped") that has no stack. It wraps the
// calls from outside the app (an init script of the smoke's own contexts) and logs through the console; the app carries nothing for it. Not a check: it changes no verdict.
export function rejectionProbe(): void {
  const say = (what: string) => console.log(`SMOKE-PROBE ${what}`);
  const wrap = (proto: object | undefined, name: string, label: string): void => {
    const target = proto as Record<string, unknown> | undefined;
    const original = target?.[name];
    if (typeof original !== "function") return;
    target![name] = function (this: unknown, ...args: unknown[]) {
      const at = (new Error().stack ?? "").split("\n").slice(1, 5).map((line) => line.trim().slice(0, 90)).join(" < ");
      const result = (original as (...rest: unknown[]) => unknown).apply(this, args);
      if (result && typeof (result as Promise<unknown>).then === "function") {
        (result as Promise<unknown>).then(undefined, (error: unknown) => {
          const named = error as { name?: string; message?: string };
          say(`${label} rejected ${named.name}: ${named.message} (${document.visibilityState}, ${document.readyState}) called from ${at}`);
        });
      }
      return result;
    };
  };
  wrap(globalThis.CacheStorage?.prototype, "open", "caches.open");
  wrap(globalThis.CacheStorage?.prototype, "keys", "caches.keys");
  wrap(globalThis.CacheStorage?.prototype, "match", "caches.match");
  wrap(globalThis.CacheStorage?.prototype, "delete", "caches.delete");
  for (const name of ["keys", "match", "put", "delete", "add"]) wrap(globalThis.Cache?.prototype, name, `cache.${name}`);
  for (const name of ["register", "getRegistration", "getRegistrations"]) wrap(globalThis.ServiceWorkerContainer?.prototype, name, `serviceWorker.${name}`);
  wrap(globalThis.ServiceWorkerRegistration?.prototype, "update", "registration.update");
  for (const name of ["getDirectory", "estimate", "persist", "persisted"]) wrap(globalThis.StorageManager?.prototype, name, `storage.${name}`);
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason as { name?: string; message?: string; stack?: string } | undefined;
    say(`unhandled rejection ${reason?.name}: ${reason?.message} (${document.visibilityState}, ${document.readyState}) ${(reason?.stack ?? "").split("\n").slice(0, 3).join(" < ").slice(0, 200)}`);
  });
  window.addEventListener("pagehide", () => say("pagehide"));
}
