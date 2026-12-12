// The campaign log's words in English (docs/design-system.md, Campaign log): the sheet's headings and the lines the app writes on it. Card, hero and campaign names, the campaign cards' own
// log headings (Treasures, Beldis, the Marshes, XP) and the sentences the campaign layer builds stay as the data gives them. The Italian entry is in it/log.ts.
import type { Word } from "../types.ts";

export const log = {
  logNotHere: "That playthrough is not on this phone.",
  logTitle: "Campaign Log",
  logHeroes: "Heroes",
  logFallen: "Fallen Heroes",
  logThreat: "Threat Modifiers",
  logCaptives: "Captives",
  logPrisoner: "Prisoner",
  logUsedOnce: "Used this campaign",
  logNextCampaign: "Next Campaign",
  logScenariosDone: "Scenarios Completed",
  logNotCompleted: "Not completed",
  logRoundsScore: (rounds: number, score: number) => `${rounds} rounds · ${score}`,
  logTotal: "Campaign Total",
  logNotes: "Notes",
  logNotePlaceholder: "Write a note",
  logSaveNotes: "Save notes",
  logNone: "None",
  logPlayerPrefix: (seat: number) => `Player ${seat}: `,
  logCaptiveSeat: (seat: number) => ` (Player ${seat})`,
  logOn: " on ",
  logUsed: " · used",
} satisfies Record<string, Word>;
