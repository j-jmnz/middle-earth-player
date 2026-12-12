// The update offer's words in English (docs/design-system.md, Update ribbon): the ribbon, the table menu's row, Settings' Check now, and the web app's waiting service worker.
// The Italian entry is in it/update.ts.
import type { Word } from "../types.ts";

export const update = {
  updateOfferTitle: (version: string) => `Version ${version} is available`,
  updateOfferDetail: (current: string) => `You have ${current}. Your saves are kept.`,
  updateLinkHint: "Opens the release page in your browser",
  updateLinkLabel: (version: string) => `Download version ${version}`,
  updateCloseNext: "Close until the next version",
  updateCloseNow: "Close for now",
  updateMonth: (month: number) => ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month] ?? "",
  updateReleased: (day: number, month: string, year: number) => `Released ${day} ${month} ${year}`,
  updateCheckNow: "Check now",
  updateCheckNowHint: "Asks GitHub for the latest release now",
  updateNotRelease: "This build is not a release, so it does not check.",
  updateAsking: "Asking GitHub…",
  updateFailed: "GitHub did not answer. Try again later.",
  updateLatest: "You have the latest version.",
  updateWorkerTitle: "A new version is ready",
  updateWorkerDetail: "Your saves are kept.",
  updateWorkerAction: "Reload",
  updateWorkerHint: "Loads the new version of the app",
} satisfies Record<string, Word>;
