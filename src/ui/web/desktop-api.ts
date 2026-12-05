// The object the desktop shell's preload puts on `window` (desktop/preload.ts), as the page reads it: the screen-reader flag (accessibility.canvaskit.ts) and the window's full screen
// (full-screen.ts). A browser has no shell, so it is null there; each reader checks the members it needs, since an older shell may lack some. Web only.

// The name desktop/identity.ts gives the preload's object (src/ui/web/desktop-api.test.ts pins the two together).
export const DESKTOP_API = "middleEarthDesktop";

/** The shell's object, or null without the shell. */
export function desktopApi(): Readonly<Record<string, unknown>> | null {
  const api = (globalThis as Record<string, unknown>)[DESKTOP_API];
  return typeof api === "object" && api !== null ? (api as Record<string, unknown>) : null;
}
