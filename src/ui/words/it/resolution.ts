// The Resolution's and the standalone outcome's words in Italian, typed against en/resolution.ts. What the campaign layer builds and the card names stay English.
import type { resolution as english } from "../en/resolution.ts";
import type { WordsOf } from "../types.ts";

export const resolution: WordsOf<typeof english> = {
  resVictory: "Vinto",
  resDefeat: "Perso",
  resTheEnd: "Fine",

  resLostConsequence: "Scenario perso. Nel diario non viene scritto nulla.",
  resBackToPath: "Torna al percorso",
  resNotOver: "Lo scenario non è ancora finito.",
  resNoScenario: "Nessuno scenario è aperto.",
  resEndedAll: "Tutti i giocatori sono caduti. Lo scenario finisce qui e la campagna continua.",
  resConfirm: "Conferma",
  resFinishCampaign: "Concludi la campagna",
  resAnswered: (seat: number, words: string) => `Giocatore ${seat}: ${words}`,
  resUndo: "Annulla mossa",

  resScore: "Punti",
  resRounds: "Round",
  resVictoryPoints: "PV",
  resThreatBoth: "Minaccia, entrambi",
  resFinalThreat: "Minaccia finale",
  resLowerBetter: "Un punteggio più basso è meglio.",
  resScoreAdds: "Come si somma il punteggio",
  resVictoryDisplay: "Carte vittoria",

  outcomeNotOpen: "Questa partita non è aperta.",
  outcomeNotOver: "La partita non è ancora finita.",
  outcomePlayAgain: "Gioca ancora",
  outcomeLostRounds: (count: number) => `${count} ${count === 1 ? "round completato" : "round completati"}.`,
  outcomeScoreLine: (score: number) => `Punteggio ${score}. Più basso è meglio.`,
  outcomeWonLine: (rounds: number, points: number) => `${rounds} ${rounds === 1 ? "round completato" : "round completati"} · ${points} ${points === 1 ? "punto vittoria" : "punti vittoria"}`,

  endWonWithLine: (name: string, line: string) => `${name} vinta. ${line}`,
  endWon: (name: string) => `${name} vinta.`,
  endLostWithLine: (name: string, line: string) => `${name} persa. ${line}`,
  endComplete: (name: string, scenarios: number) => `${name} è completa: ${scenarios} scenari vinti su ${scenarios}.`,

  carryAnd: "e",
  carryPerPlayerBefore: "una copia di ",
  carryPerPlayerAfter: " per ogni giocatore",
  carryCopiesBefore: (count: number) => `${count} copie di `,
  carryHeroes: (count: number) => `${count} ${count === 1 ? "eroe" : "eroi"}`,
  carryFallenHeroes: (count: number) => `${count} ${count === 1 ? "eroe caduto" : "eroi caduti"}`,
  carryCaptives: (count: number) => `${count} ${count === 1 ? "prigioniero" : "prigionieri"}`,
  carryPoolCards: (count: number) => `${count} ${count === 1 ? "carta nel pool" : "carte nel pool"}`,
  carryEnemies: (count: number) => `${count} ${count === 1 ? "nemico sotto The Black Gate" : "nemici sotto The Black Gate"}`,
  carryPenalty: (signed: string) => `una penalità di minaccia di ${signed}`,
  carryPenalties: (words: string) => `penalità di minaccia (${words})`,
  carryEmptyLog: "un diario vuoto",
  carryWaits: (names: string, many: boolean) => `${names} ${many ? "aspettano" : "aspetta"} la tua prossima campagna.`,
};
