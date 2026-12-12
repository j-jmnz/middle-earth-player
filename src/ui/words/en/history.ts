// History's words in English (docs/design-system.md, History): the library's kinds, sections and cards, the words each run is told with, and the asks of Manage. Scenario, campaign, hero and
// card names, the loss causes the engine gives and the share card's words stay as the data and the engine give them. The Italian entry is in it/history.ts.
import type { Word } from "../types.ts";

export const history = {
  histKindCampaign: "Campaign",
  histShow: "Show",
  histFinished: "Finished",
  histArchived: "Archived",
  histCountPlaythroughs: (count: number) => `${count} ${count === 1 ? "playthrough" : "playthroughs"}`,
  histCountGames: (count: number) => `${count} ${count === 1 ? "game" : "games"}`,
  histManage: "Manage",
  histArchive: "Archive",
  histRestore: "Restore",
  histDelete: "Delete",
  histDeleteForGood: "Delete for good",
  histKeep: "Keep",
  histToastArchived: (name: string) => `Archived ${name}`,
  histToastRestored: (name: string) => `Restored ${name}`,
  histToastDeleted: (name: string) => `Deleted ${name}`,
  histRevealMissing: "That game is not in the list. It may be archived or deleted.",
  histEmptyCampaign: "No playthrough yet. Start one from Campaigns.",
  histEmptyGame: "No game yet. Pick a scenario on Scenarios to deal one.",
  histDeleteSave: (described: string) => `Delete ${described}? Its log, pool and any open scenario are gone for good. Your decks stay.`,
  histDeleteGame: (described: string) => `Delete ${described}? It is gone for good. Your decks stay.`,
  histPlayer: (seat: number) => `Player ${seat}`,
  histNoRuns: "No runs yet",

  // Where a game's card leads: the line on the card and the verb a screen reader leads with.
  histSeeOutcome: "See the outcome",
  histOutcomeOf: "Outcome of",
  histResume: "Resume",
  histPlayAgain: "Play again",

  // How a run went.
  histEnded: "Ended",
  histEndedWith: (cause: string) => `Ended · ${cause}`,
  histLostWith: (cause: string) => `Lost · ${cause}`,
  histRounds: (count: number) => `${count} ${count === 1 ? "round" : "rounds"}`,
  histThreat: (threats: string) => `threat ${threats}`,
  histScore: (score: number) => `Score ${score}`,
  histVictoryPoints: (count: number) => `${count} ${count === 1 ? "victory point" : "victory points"}`,
  histReward: (names: string) => `Reward: ${names}`,
  histLessThanMinute: "<1 min",
  histMinutes: (minutes: number) => `${minutes} min`,
  histHoursMinutes: (hours: number, minutes: string) => `${hours} h ${minutes} min`,
  histDaysHours: (days: number, hours: number) => `${days} d ${hours} h`,
  histPlayed: (length: string) => `played ${length}`,
  histAway: (length: string) => `away ${length}`,
  histInAll: (length: string) => `${length} in all`,
  histRebased: "continued after an update",
  histStarted: (date: string) => `started ${date}`,
  histProgress: (done: number, total: number) => `${done} of ${total} completed`,
} satisfies Record<string, Word>;
