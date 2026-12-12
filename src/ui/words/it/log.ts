// The campaign log's words in Italian, typed against en/log.ts. Card, hero and campaign names, and the campaign cards' own log headings, stay English.
import type { log as english } from "../en/log.ts";
import type { WordsOf } from "../types.ts";

export const log: WordsOf<typeof english> = {
  logNotHere: "Questa partita non è su questo telefono.",
  logTitle: "Diario della campagna",
  logHeroes: "Eroi",
  logFallen: "Eroi caduti",
  logThreat: "Modificatori di minaccia",
  logCaptives: "Prigionieri",
  logPrisoner: "Prigioniero",
  logUsedOnce: "Usate in questa campagna",
  logNextCampaign: "Prossima campagna",
  logScenariosDone: "Scenari completati",
  logNotCompleted: "Da fare",
  logRoundsScore: (rounds: number, score: number) => `${rounds} round · ${score}`,
  logTotal: "Totale della campagna",
  logNotes: "Note",
  logNotePlaceholder: "Scrivi una nota",
  logSaveNotes: "Salva le note",
  logNone: "Nessuno",
  logPlayerPrefix: (seat: number) => `Giocatore ${seat}: `,
  logCaptiveSeat: (seat: number) => ` (Giocatore ${seat})`,
  logOn: " su ",
  logUsed: " · usata",
};
