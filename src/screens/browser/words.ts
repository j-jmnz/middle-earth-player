// What the web app says when the browser decides something for it: the install steps, and the two screens that replace the app (docs/architecture.md, Web app).
// Plain words, as the rest of the app speaks. Pure, so a test reads them. No "tap" or "click": the web app words a tap as a click for a mouse (src/ui/web/click-words.ts), and these steps are read on
// a phone and on a computer alike.
import type { System } from "../../ui/web/browser-check";
import { wordsNow, type Words } from "../../ui/words";


// --- Install steps (iOS, in a tab) ---
export const INSTALL_TITLE = "Add the app to your Home Screen";
export const INSTALL_SENTENCE = "Then it opens like any other app, works offline and keeps your games safe.";
export const INSTALL_STEPS: readonly string[] = [
  "Choose Share. It's in the page's toolbar or under the ••• menu.",
  "Scroll down. Choose Add to Home Screen.",
  "Choose Add. Then open the app from your Home Screen.",
];
/** What the steps' sheet says about the tab: Safari, or "This browser" for any other browser on iOS (which deletes the games the same way). */
export function installWarning(safari: boolean): string {
  return `${safari ? "Safari" : "This browser"} deletes the games in this tab after a week away. The Home Screen app won't have them.`;
}
export const INSTALL_CONTINUE = "To bring them over, use Back up in Settings, Saves here, then Restore in the app.";
export const NOT_NOW = "Not now";

// --- Settings, Saves: where the steps and the Install button are found again ---
export const INSTALL_ROW_TITLE = "Install the app";
/** On Android the row above is the Android app's, so this one names the web app. */
export function installRowTitle(android: boolean): string {
  return android ? "Add the web app to the Home screen" : INSTALL_ROW_TITLE;
}
export function installRowSteps(safari: boolean): string {
  return `Use the Share button of ${safari ? "Safari" : "this browser"} to add the app to your Home Screen. Games in this tab are deleted after a week away.`;
}
export const INSTALL_ROW_PROMPT = "Opens the app in its own window, without the browser bar.";
export const SHOW_STEPS = "Show the steps";
export const INSTALL = "Install";

// --- The Android app notice (Android, any browser that runs the app) ---
export const ANDROID_TITLE = "Get the Android app";
export const ANDROID_SENTENCE = "The Android app plays faster and feels better than the web app.";
export const ANDROID_FILE = "It's a file download, not the Play Store, so Android asks you to allow the install.";
export const ANDROID_NO_GAMES = "Games you play here don't carry over to the Android app.";
export const ANDROID_GET = "Download the app";
export const ANDROID_STAY = "Stay in the web app";
export const ANDROID_CLOSE = "Close";
export const ANDROID_HINT = "Opens the download of the Android app";
/** What the sheet adds after a tap on Download: the file is on its way. The browser is named only when it is known to be Chrome. */
export function androidDownloading(chrome: boolean): string {
  return `The file is downloading. Open it, then ${chrome ? "let Chrome install it" : "allow the install"}.`;
}

// --- Settings, Saves: where the Android notice is found again (the row's title is the sheet's) ---
export const ANDROID_ROW_DETAIL = `${ANDROID_SENTENCE} ${ANDROID_FILE} ${ANDROID_NO_GAMES}`;
export const ANDROID_ROW_ACTION = "Download";

// --- The backup line of the Saves page ---
/**
 * The line about the last backup: on the Saves page the day and the time, under Saves on the first page of Settings the day, or "No backup yet". A render passes the table it reads
 * (`w`, the Settings words), so a language change reaches the line.
 */
export function backupLine(at: number | null, format: (at: number) => string, w: Words = wordsNow()): string {
  return at === null ? w.backupNone : w.backupLast(format(at));
}

/** The day and the time as this browser's own locale writes them. */
export function localTime(at: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}

/** The day alone ("2 December"), for the line under Saves on the first page of Settings. */
export function localDay(at: number): string {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long" }).format(new Date(at));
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
  return `This page is open ${where}. In-app browsers can lose your games, so the app won't start here.`;
}

/** The steps to leave an app's browser, by system. Every app puts its menu in a different place, so the last step is the address. */
export function inAppSteps(system: System): readonly string[] {
  const browser = browserName(system);
  if (system === "ios") return ["Open this page's Share button or ••• menu.", `Choose Open in ${browser}.`, "If it's not there, copy the address below into Safari."];
  if (system === "android") return ["Open this page's ⋮ or ••• menu.", `Choose Open in ${browser}, or Open in browser.`, "If it's not there, copy the address below into Chrome."];
  return ["Open this page's menu.", "Choose Open in browser.", "If it's not there, copy the address below into your browser."];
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
export const COPY_FAILED = "Couldn't copy. Press and hold the address to copy it.";
