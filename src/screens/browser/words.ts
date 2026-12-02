// What the web app says when the browser decides something for it: the install steps, and the two screens that replace the app (docs/architecture.md, Web app).
// Plain words, as the rest of the app speaks. Pure, so a test reads them. No "tap" or "click": the web app words a tap as a click for a mouse (src/ui/web/click-words.ts), and these steps are read on
// a phone and on a computer alike.
import type { System } from "../../ui/web/browser-check";


// --- Install steps (iOS, in a tab) ---
export const INSTALL_TITLE = "Add the app to your Home Screen";
export const INSTALL_SENTENCE = "Then it opens like any other app, works with no network and keeps your games safe.";
export const INSTALL_STEPS: readonly string[] = [
  "Choose Share. Its button is in the bar of the page, or under the ••• menu.",
  "Scroll down. Choose Add to Home Screen.",
  "Choose Add. Then open the app from your Home Screen.",
];
/** What the steps' sheet says about the tab: Safari, or "This browser" for any other browser on iOS (which deletes the games the same way). */
export function installWarning(safari: boolean): string {
  return `${safari ? "Safari" : "This browser"} deletes the games you play in this tab after a week away. They do not move to the app on your Home Screen.`;
}
export const INSTALL_MOVE = "To move games, use Back up saves in Settings here, then Restore in the app.";
export const NOT_NOW = "Not now";

// --- Settings, Saves: where the steps and the Install button are found again ---
export const INSTALL_ROW_TITLE = "Install the app";
export function installRowSteps(safari: boolean): string {
  return `Add the app to your Home Screen with the Share button of ${safari ? "Safari" : "this browser"}. Games you play in this tab are deleted after a week away.`;
}
export const INSTALL_ROW_PROMPT = "Opens the app in a window of its own, with no browser bar, like any other app.";
export const SHOW_STEPS = "Show the steps";
export const INSTALL = "Install";

// --- The Android app notice (Android, any browser that runs the app) ---
export const ANDROID_TITLE = "Get the Android app";
export const ANDROID_SENTENCE = "On Android, the app from the download plays faster and feels better than the web app.";
export const ANDROID_WARNING = "Games you play here do not move to it by themselves.";
export const ANDROID_GET = "Download the app";
export const ANDROID_STAY = "Stay in the web app";

// --- Settings, Saves: where the Android notice is found again ---
export const ANDROID_ROW_TITLE = "Get the Android app";
export const ANDROID_ROW_DETAIL = "The app from the download plays faster and feels better than the web app. Games you play here do not move to it by themselves.";
export const ANDROID_ROW_ACTION = "Download";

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
export const PRIVATE_WINDOW_SENTENCE = "Open this address in a normal window, not a private one.";
export const UPDATE_IOS_SENTENCE = "Update your iPhone or iPad, then open this address in Safari.";

/**
 * What the cannot-run screen asks, by what is missing and the system: when only the storage probe failed the page is most likely a private window; on iOS the rest means an old system;
 * anywhere else the player is sent to a browser that has it all.
 */
export function cannotRunSentence(lacks: readonly string[], system: System): string {
  if (lacks.length === 1 && lacks[0] === "private file storage") return PRIVATE_WINDOW_SENTENCE;
  return system === "ios" ? UPDATE_IOS_SENTENCE : CANNOT_RUN_SENTENCE;
}
export const COPY_ADDRESS = "Copy address";
export const COPIED = "Address copied";
export const COPY_FAILED = "Copy did not work. Press and hold the address to copy it.";
