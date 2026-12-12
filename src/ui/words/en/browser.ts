// The words of the screens that replace the web app (docs/design-system.md, Browser screens) in English: a browser inside another app, a browser that cannot run the app, a second tab, and the
// database failure. No "tap" or "click" in the steps: they are read on a phone and on a computer alike. The Italian entry is in it/browser.ts.
import type { Word } from "../types.ts";

export const browser = {
  browserYours: "your browser",
  inAppTitleOther: "Open in your browser",
  inAppTitleIn: (browser: string) => `Open in ${browser}`,
  inAppWhereAnother: "inside another app",
  inAppWhere: (app: string) => `inside ${app}`,
  inAppSentence: (where: string) => `This page is open ${where}. In-app browsers can lose your games, so the app won't start here.`,
  inAppIosMenu: "Open this page's Share button or ••• menu.",
  inAppIosChoose: "Choose Open in Safari.",
  inAppIosCopy: "If it's not there, copy the address below into Safari.",
  inAppAndroidMenu: "Open this page's ⋮ or ••• menu.",
  inAppAndroidChoose: "Choose Open in Chrome, or Open in browser.",
  inAppAndroidCopy: "If it's not there, copy the address below into Chrome.",
  inAppOtherMenu: "Open this page's menu.",
  inAppOtherChoose: "Choose Open in browser.",
  inAppOtherCopy: "If it's not there, copy the address below into your browser.",
  cannotRunTitle: "This browser cannot run the app",
  cannotRunSentence: "Open this address in Safari or Chrome.",
  cannotRunPrivate: "Open this address in a normal window, not a private one.",
  cannotRunUpdateIos: "Update your iPhone or iPad, then open this address in Safari.",
  cannotRunMissing: (list: string) => `Missing here: ${list}.`,
  copyAddress: "Copy address",
  copyDone: "Address copied",
  copyFailed: "Couldn't copy. Press and hold the address to copy it.",

  // The second tab, and the database failure screens.
  otherTabTitle: "The app is open in another tab",
  otherTabOnlyOne: "Only one tab or window can use your games at a time.",
  otherTabClose: "Close this one and switch back. If you already closed the other, this page opens the app in a moment.",
  otherTabRetry: "Try again",
  databaseTitlePhone: "Database",
  databaseTitle: "Your saves",
  databaseCouldNot: "Your saves couldn't be read just now.",
  databaseNothingChanged: "Nothing was changed. Try again in a moment.",
  databaseRetry: "Retry",
} satisfies Record<string, Word>;
