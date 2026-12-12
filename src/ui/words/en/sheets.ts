// The first-launch sheets' words in English (docs/design-system.md, Pictures on this device, Install steps): the web app's question about pictures, the official downloads' question and the run it leaves,
// and the install steps and the Android app notice of the web app. The Italian entry is in it/sheets.ts.
import type { Word } from "../types.ts";

export const sheets = {
  // The web app's first-launch question: the three answers as the sheet's buttons say them (Storage says them short).
  askTitle: "Pictures for offline play",
  askSentence: "Card pictures are saved on this device so you can play offline. You can change this in Settings, Storage.",
  askQuestion: "How should they come?",
  modeLabelPlay: "Download as I play",
  modeLabelEverything: "Download everything now",
  modeLabelAsk: "Only download when I ask",

  // The official downloads' question (phone and desktop) and the run it shows after Download now. `size` is the download's size; `wifi` is the same with the advice to use Wi-Fi.
  officialAskTitle: "Card pictures",
  officialAskSentence: (size: string) =>
    `Card pictures aren't built into the app, which keeps updates small. They download from ringsplayer.app (${size}) and stay on this device. Later updates only fetch new or changed ones. Until a picture arrives, its card shows as text.`,
  officialAskSizeWifi: (size: string) => `${size}, so Wi-Fi is best`,
  officialAskDownload: "Download now",
  officialAskLater: "Later",
  officialAskLaterNote: "You can start it in Settings, Storage.",
  officialAskClose: "Close. You'll be asked again next launch.",
  officialRunDone: "Card pictures downloaded.",
  officialRunStopped: (percent: number) => `Download stopped at ${percent}%`,
  officialRunDownloading: (percent: number) => `Downloading ${percent}%`,
  officialRunNote: "It keeps downloading while you play. Check progress in Settings, Storage.",
  officialRunContinue: "Continue",
  officialRunRetry: "Try again",
  officialRunClose: "Close",

  // The iOS install steps (Safari in a tab) and where Settings, Saves finds them again.
  installTitle: "Add the app to your Home Screen",
  installSentence: "Then it opens like any other app, works offline and keeps your games safe.",
  installStepShare: "Choose Share. It's in the page's toolbar or under the ••• menu.",
  installStepScroll: "Scroll down. Choose Add to Home Screen.",
  installStepAdd: "Choose Add. Then open the app from your Home Screen.",
  installWarning: (browser: string) => `${browser} deletes the games in this tab after a week away. The Home Screen app won't have them.`,
  installContinue: "To bring them over, use Back up in Settings, Saves here, then Restore in the app.",
  installNotNow: "Not now",
  installRowTitle: "Install the app",
  installRowTitleAndroid: "Add the web app to the Home screen",
  installRowSteps: (browser: string) => `Use the Share button of ${browser} to add the app to your Home Screen. Games in this tab are deleted after a week away.`,
  installRowPrompt: "Opens the app in its own window, without the browser bar.",
  installShowSteps: "Show the steps",
  installNow: "Install",
  browserThis: "This browser",
  browserThisLower: "this browser",

  // The Android app notice.
  androidTitle: "Get the Android app",
  androidSentence: "The Android app plays faster and feels better than the web app.",
  androidFile: "It's a file download, not the Play Store, so Android asks you to allow the install.",
  androidNoGames: "Games you play here don't carry over to the Android app.",
  androidGet: "Download the app",
  androidStay: "Stay in the web app",
  androidClose: "Close",
  androidHint: "Opens the download of the Android app",
  androidDownloadingChrome: "The file is downloading. Open it, then let Chrome install it.",
  androidDownloadingOther: "The file is downloading. Open it, then allow the install.",
} satisfies Record<string, Word>;
