// What the web app says when the browser decides something for it: the install steps, and the two screens that replace the app (docs/architecture.md, Web app).
// Plain words, as the rest of the app speaks. Pure, so a test reads them. No "tap" or "click": the web app words a tap as a click for a mouse (src/ui/web/click-words.ts), and these steps are read on
// a phone and on a computer alike.
import type { System } from "../../ui/web/browser-check";
import { wordsNow, type Words } from "../../ui/words";


// --- Install steps (iOS, in a tab) ---
/** The steps, in order, as a list of sentences. */
export const installSteps = (w: Words): readonly string[] => [w.installStepShare, w.installStepScroll, w.installStepAdd];
/** What the steps' sheet says about the tab: Safari, or "This browser" for any other browser on iOS (which deletes the games the same way). */
export function installWarning(safari: boolean, w: Words = wordsNow()): string {
  return w.installWarning({ browser: safari ? "Safari" : w.browserThis });
}

// --- Settings, Saves: where the steps and the Install button are found again ---
/** On Android the row above is the Android app's, so this one names the web app. */
export function installRowTitle(android: boolean, w: Words = wordsNow()): string {
  return android ? w.installRowTitleAndroid : w.installRowTitle;
}
export function installRowSteps(safari: boolean, w: Words = wordsNow()): string {
  return w.installRowSteps({ browser: safari ? "Safari" : w.browserThisLower });
}

// --- The Android app notice (Android, any browser that runs the app) ---
/** What the sheet adds after a tap on Download: the file is on its way. The browser is named only when it is known to be Chrome. */
export function androidDownloading(chrome: boolean, w: Words = wordsNow()): string {
  return chrome ? w.androidDownloadingChrome : w.androidDownloadingOther;
}

// --- Settings, Saves: where the Android notice is found again (the row's title is the sheet's) ---
export const androidRowDetail = (w: Words): string => `${w.androidSentence} ${w.androidFile} ${w.androidNoGames}`;

// --- The backup line of the Saves page ---
/**
 * The line about the last backup: on the Saves page the day and the time, under Saves on the first page of Settings the day, or "No backup yet". A render passes the table it reads
 * (`w`, the Settings words), so a language change reaches the line.
 */
export function backupLine(at: number | null, format: (at: number) => string, w: Words = wordsNow()): string {
  return at === null ? w.backupNone : w.backupLast({ time: format(at) });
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
export function browserName(system: System, w: Words = wordsNow()): string {
  if (system === "ios") return "Safari";
  if (system === "android") return "Chrome";
  return w.browserYours;
}

export function inAppTitle(system: System, w: Words = wordsNow()): string {
  return system === "other" ? w.inAppTitleOther : w.inAppTitleIn({ browser: browserName(system, w) });
}

export function inAppSentence(app: string, w: Words = wordsNow()): string {
  return w.inAppSentence({ where: app === "another app" ? w.inAppWhereAnother : w.inAppWhere({ app }) });
}

/** The steps to leave an app's browser, by system. Every app puts its menu in a different place, so the last step is the address. */
export function inAppSteps(system: System, w: Words = wordsNow()): readonly string[] {
  if (system === "ios") return [w.inAppIosMenu, w.inAppIosChoose, w.inAppIosCopy];
  if (system === "android") return [w.inAppAndroidMenu, w.inAppAndroidChoose, w.inAppAndroidCopy];
  return [w.inAppOtherMenu, w.inAppOtherChoose, w.inAppOtherCopy];
}

/**
 * What the cannot-run screen asks, by what is missing and the system: when only the storage probe failed the page is most likely a private window; on iOS the rest means an old system;
 * anywhere else the player is sent to a browser that has it all.
 */
export function cannotRunSentence(lacks: readonly string[], system: System, w: Words = wordsNow()): string {
  if (lacks.length === 1 && lacks[0] === "private file storage") return w.cannotRunPrivate;
  return system === "ios" ? w.cannotRunUpdateIos : w.cannotRunSentence;
}
