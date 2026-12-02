// What the web app says when the browser decides something for it: the install steps, and the two screens that replace the app (docs/plans/pwa-iphone-ipad.md, Phase 3).
// Plain words, as the rest of the app speaks. Pure, so a test reads them. No "tap" or "click": the web app words a tap as a click for a mouse (src/ui/web/click-words.ts), and these steps are read on
// a phone and on a computer alike.
import type { System } from "../../ui/web/browser-check";


// --- Install steps (iOS, in a tab) ---
export const INSTALL_TITLE = "Add the app to your Home Screen";
export const INSTALL_SENTENCE = "Then it opens like any other app, works with no network and keeps your games safe.";
export const INSTALL_STEPS: readonly string[] = [
  "Open the Share menu. Its button is in the bar at the bottom of the screen, or at the top on an iPad.",
  "Scroll down. Choose Add to Home Screen.",
  "Choose Add. Then open the app from your Home Screen.",
];
export const INSTALL_WARNING = "Safari deletes the games you play in this tab after a week away. They do not move to the app on your Home Screen.";
export const INSTALL_MOVE = "To move games, use Back up saves in Settings here, then Restore in the app.";
export const NOT_NOW = "Not now";

// --- Settings, Saves: where the steps and the Install button are found again ---
export const INSTALL_ROW_TITLE = "Install the app";
export const INSTALL_ROW_STEPS = "Add the app to your Home Screen with the Share button of Safari. Games you play in this tab are deleted after a week away.";
export const INSTALL_ROW_PROMPT = "Opens the app in a window of its own, with no browser bar, like any other app.";
export const SHOW_STEPS = "Show the steps";
export const INSTALL = "Install";

// --- The backup line of the Saves page ---
export const NO_BACKUP = "No backup yet";

/** The Saves page's line about the last backup: the day and the time, or "No backup yet". */
export function backupLine(at: number | null, format: (at: number) => string): string {
  return at === null ? NO_BACKUP : `Last backup: ${format(at)}`;
}

/** The day and the time as this browser's own locale writes them. */
export function localTime(at: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}

// --- The screens that replace the app ---
/** The real browser to name on each system. */
export function browserName(system: System): string {
  if (system === "ios") return "Safari";
  if (system === "android") return "Chrome";
  return "your browser";
}

export function inAppTitle(system: System): string {
  return system === "other" ? "Open in your browser" : `Open in ${browserName(system)}`;
}

export function inAppSentence(app: string): string {
  const where = app === "another app" ? "inside another app" : `inside ${app}`;
  return `This page is open ${where}. An app's own browser can lose your games, so the app does not start here.`;
}

/** The steps to leave an app's browser, by system. Every app puts its menu in a different place, so the last step is the address. */
export function inAppSteps(system: System): readonly string[] {
  const browser = browserName(system);
  if (system === "ios") return ["Open the Share button or the ••• menu of this page.", `Choose Open in ${browser}.`, "If you do not see it, copy the address below and paste it in Safari."];
  if (system === "android") return ["Open the ⋮ or ••• menu of this page.", `Choose Open in ${browser}, or Open in browser.`, "If you do not see it, copy the address below and paste it in Chrome."];
  return ["Open the menu of this page.", "Choose Open in browser.", "If you do not see it, copy the address below and paste it in your browser."];
}

export const CANNOT_RUN_TITLE = "This browser cannot run the app";
export const CANNOT_RUN_SENTENCE = "Open this address in Safari or Chrome.";
export const COPY_ADDRESS = "Copy address";
export const COPIED = "Address copied";
