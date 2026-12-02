// When the first-launch pictures question shows (ask-sheet.tsx), as a plain function so a test reads the rule (docs/architecture.md, Web app, Browsers). The question waits for the install steps
// (browser/install-sheet.tsx) and for the Android notice (browser/android-sheet.tsx): the tab on iOS never asks, and a player who goes to the Android app is not asked to download pictures here. Both are
// "still to answer" from the start of the launch, also before the web app's settings are read, so the question never shows in the gap before a stored answer is known.

export type AskFacts = {
  /** The pictures settings are read. */
  loaded: boolean;
  /** The question was answered before. */
  asked: boolean;
  /** An iPhone's or iPad's browser tab: the install steps are needed (the installed app asks). */
  inTab: boolean;
  /** The Android notice is still to be answered (`useAndroidPending`: true until the web settings say it was). */
  androidPending: boolean;
  /** The route is a table. */
  onTable: boolean;
};

/** Whether the question shows now. */
export function picturesAskShows(facts: AskFacts): boolean {
  return facts.loaded && !facts.asked && !facts.inTab && !facts.androidPending && !facts.onTable;
}
