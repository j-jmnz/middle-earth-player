// The Home words in English (docs/design-system.md, Navigation, Campaigns (campaign list) and Scenarios): the dock's tabs, the hubs' heads and rows, the
// fold counts, the Source control and the lines a playthrough or a game is worded with. Names of campaigns, scenarios and boxes stay as the data gives them.
// The Italian entry is in it/home.ts.
import type { Word } from "../types.ts";

export const home = {
  // The dock and the rail: the tabs' names and the heads of the hubs.
  tabCampaigns: "Campaigns",
  tabScenarios: "Scenarios",
  tabDecks: "Decks",
  tabCards: "Cards",
  tabRules: "Rules",
  clearSearch: "Clear search",

  // The pills on a hub's head.
  hubHistory: "History",
  hubHistoryCampaigns: "History: playthroughs in progress, finished and archived",
  hubHistoryGames: "History: games in progress, finished and archived",
  hubFeats: "Feats",
  hubFeatsLabel: "Feats: the feats you have earned and the achievements",

  // The hubs' headings and what their folds hold.
  hubOtherJourneys: "Other journeys",
  hubOtherGames: "Other games",
  hubNewPlaythrough: "New playthrough",
  hubComingLater: "Coming later",
  runMoreFor: (name: string) => `More for ${name}`,
  runMenuHint: "Opens a menu with Archive",
  runMenuClose: "Close the menu",
  runArchiveHint: "Moves it to History. Restore brings it back.",
  runOpenCampaign: "Open campaign",
  runArchiveJourney: "Archive journey",
  runResume: "Resume",
  runArchiveGame: "Archive game",
  hubOpensCampaign: "Opens the campaign",
  hubOpensBriefing: "Opens its briefing",
  hubNewPlaythroughOf: (name: string, scenarios: string) => `New playthrough of ${name}, ${scenarios}`,
  unitScenario: (count: number) => `${count} ${count === 1 ? "scenario" : "scenarios"}`,
  unitCampaign: (count: number) => `${count} ${count === 1 ? "campaign" : "campaigns"}`,
  foldedWord: "folded",
  foldCollapseAll: "Collapse all",
  foldExpandAll: "Expand all",
  foldToggled: (title: string, nowFolded: boolean) => `${title} ${nowFolded ? "folded" : "unfolded"}`,

  // A hero's words.
  hubFellowship: (spoken: string) => `Fellowship: ${spoken}`,
  hubPlayerNames: (seat: number, names: string) => `Player ${seat}: ${names}`,
  hubResumeLabel: (name: string, described: string) => `Resume ${name}, ${described}`,
  hubFullPath: "Full path",
  hubCampaignLog: "Campaign log",
  hubFullPathLabel: (described: string) => `Full path, ${described}`,
  hubCampaignLogLabel: (described: string) => `Campaign log, ${described}`,

  // How a playthrough is worded in the lists.
  seatSolo: "True solo",
  seatTwo: "Two-handed",
  describeSave: (name: string, seats: string, done: number, total: number) => `${name}, ${seats}, ${done} of ${total} completed`,
  nextWordNext: "Next",
  nextWordOnTable: "On the table",
  needsChoice: "Needs a choice",
  nextSummaryLine: (word: string, name: string) => `${word}: ${name}`,
  nextSoonSummary: (name: string) => `${name} is coming soon`,
  campaignWon: "Campaign won",
  nextEyebrow: (word: string, number: number, total: number) => `${word} · Scenario ${number} of ${total}`,
  nextSoonEyebrow: (number: number, total: number) => `Coming soon · Scenario ${number} of ${total}`,

  // A locked tile's caption and what a game's status says.
  comingSoon: "Coming soon",
  cycleTag: "Cycle",
  comingCaption: (box: string, place: number) => `Coming soon · ${box} · ${place}`,
  statusPlaying: "In progress",
  statusWon: "Won",
  statusWonScore: (score: number) => `Won · score ${score}`,
  statusLost: "Lost",
  statusDropped: "Dropped",

  // The Scenarios tab.
  scnGroupCycles: "Cycles",
  scnGroupSagas: "Sagas",
  scnGroupStandalone: "Standalone",
  scnNumber: (number: number) => `Scenario ${number}`,
  scnQuestStages: (stages: number) => `${stages} quest ${stages === 1 ? "stage" : "stages"}`,
  scnSearchFans: "Search scenario, box or source",
  scnSearch: "Search scenario or box",
  scnSearchLabel: "Search scenarios",
  scnSearchHintFans: "Searches scenario, box and source names",
  scnSearchHint: "Searches scenario and box names",
  scnEmpty: "No scenario matches.",
  scnFoldAllHintFold: "Folds every box and Coming later",
  scnFoldAllHintOpen: "Opens every box and Coming later",
  scnFoundScenarios: (count: number) => `${count} ${count === 1 ? "scenario" : "scenarios"}`,
  scnFoundComing: (count: number) => `${count} coming later`,
  scnFoundNone: "No scenario matches",
  scnResumeLabel: (spoken: string) => `Resume ${spoken}`,
  scnSpoken: (name: string, caption: string) => `${name}, ${caption}`,

  // The Source control and a publisher's panel.
  sourceLabel: "Source",
  notOfficialLine: "Made by fans. Not an official product.",
  publisherPanelLabel: (name: string, mark: string, line: string) => `${name}. ${mark}. ${line}`,
} satisfies Record<string, Word>;
