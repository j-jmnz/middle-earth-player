// The words of the statistics screens (docs/design-system.md, Settings; docs/plans/anonymous-statistics.md, The app's half): the first-open sheet and the Statistics page. Plain strings, so a test reads them and
// scripts/checks/privacy-policy.test.ts holds the page's lists to the policy's. The lists say what is sent in full; the sheet is brief and points to them.
import type { NoticePart } from "../kit/notice-parts";
import type { StatsRecord } from "./record";

export const COUNT_PART: NoticePart = {
  title: "Help us know how many players we have",
  sentences: [
    "A count of players tells the project which quests and features to build next.",
    "Once a day the app says “in use”, with no identifier and nothing about your games. Turn it off in Settings, Statistics.",
  ],
  testID: "stats-sheet-count",
};

export const GAMES_PART: NoticePart = {
  title: "See how your games compare with everyone's",
  sentences: [
    "Share your finished games, and help build the win rates of each quest and hero for all players.",
    "The app sends only the quest, the heroes, the result, the rounds, the score and the feats the game earned, with no link to you.",
  ],
  testID: "stats-sheet-games",
};

export const SHEET_SHARE = "Share my games";
export const SHEET_LATER = "Not now";
export const SHEET_CLOSE = "Close and share nothing";

export const SIGNAL_TITLE = "Count of players";
export const SIGNAL_SWITCH = "Tell the project the app is in use";
export const SIGNAL_DETAIL = "Once a day, at most, while the app is open. It is on until you turn it off.";
export const SIGNAL_SENT = "What is sent";
export const SIGNAL_LIST: readonly string[] = [
  "Whether it is the first signal of this device today, this week, this month and ever.",
  "The kind of app (phone, web or desktop) and its version.",
  "Nothing else: no identifier, no name, and nothing about your games.",
];

export const GAMES_TITLE = "Community statistics";
export const GAMES_SWITCH = "Share my finished games";
export const GAMES_DETAIL = "Off until you turn it on. Each finished game is sent once, a little after it ends.";
export const GAMES_SENT = "What is sent for each game";
export const GAMES_LIST: readonly string[] = [
  "The quest, and whether it was a campaign or a standalone game.",
  "The difficulty and the mode card.",
  "The heroes of each player, and whether each deck was a pre-built one.",
  "The result, and how a lost game ended: the threat, the heroes, the quest or a defeat.",
  "The rounds, the score and each player's threat at the end.",
  "The time played, rounded to five minutes, and the day the game ended. Never the time of day.",
  "The version of the rules the game was played on.",
  "How many heroes the game destroyed, and how many times each enemy was destroyed.",
  "The feats and printed achievements the game earned.",
  "A code made from the game's id, so a game is counted once. It names nothing outside your saves.",
];
export const GAMES_FINAL = "A game that was sent cannot be deleted, because nothing says whose it is.";

export const ONLINE_TITLE = "With an online save";
export const ONLINE_LINE = "While you are signed in, the server reads the finished games in your online save and adds them to the statistics, with no link to your account.";

export const POLICY_LABEL = "Read the privacy policy";
export const POLICY_HINT = "Opens the privacy policy in your browser";

/** The line under the Statistics category in Settings' list. */
export function statsSummary(record: StatsRecord, signedIn: boolean): string {
  const signal = record.signal ? "Count signal on" : "Count signal off";
  if (signedIn) return `${signal} · Games from your online save`;
  return `${signal} · ${record.reports ? "Games shared" : "Games not shared"}`;
}
