// TEMPORARY: when a WebKit page goes away and what it leaves unhandled, logged through the console from an init script of the smoke's own contexts. The app carries nothing for it.
export function rejectionProbe(): void {
  const say = (what: string) => console.log(`SMOKE-PROBE ${what}`);
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason as { name?: string; message?: string; stack?: string } | undefined;
    say(`unhandled rejection ${reason?.name}: ${reason?.message} (${document.visibilityState}, ${document.readyState}) ${(reason?.stack ?? "").split("\n").slice(0, 3).join(" < ").slice(0, 200)}`);
  });
  window.addEventListener("pagehide", () => say("pagehide"));
}
