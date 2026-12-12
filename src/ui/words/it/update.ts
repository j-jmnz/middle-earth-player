// The update offer's words in Italian, typed against en/update.ts.
import type { update as english } from "../en/update.ts";
import type { WordsOf } from "../types.ts";

export const update: WordsOf<typeof english> = {
  updateOfferTitle: (version: string) => `È disponibile la versione ${version}`,
  updateOfferDetail: (current: string) => `Hai la versione ${current}. I tuoi salvataggi restano al sicuro.`,
  updateLinkHint: "Apre la pagina della release nel browser",
  updateLinkLabel: (version: string) => `Scarica la versione ${version}`,
  updateCloseNext: "Chiudi fino alla prossima versione",
  updateCloseNow: "Chiudi per ora",
  updateMonth: (month: number) => ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"][month] ?? "",
  updateReleased: (day: number, month: string, year: number) => `Rilasciata ${day === 8 || day === 11 ? "l'" : "il "}${day} ${month} ${year}`,
  updateCheckNow: "Controlla ora",
  updateCheckNowHint: "Chiede a GitHub l'ultima release",
  updateNotRelease: "Questa build non è una release, quindi non controlla.",
  updateAsking: "Sto chiedendo a GitHub…",
  updateFailed: "GitHub non ha risposto. Riprova più tardi.",
  updateLatest: "Hai l'ultima versione.",
  updateWorkerTitle: "C'è una nuova versione pronta",
  updateWorkerDetail: "I tuoi salvataggi restano al sicuro.",
  updateWorkerAction: "Ricarica",
  updateWorkerHint: "Carica la nuova versione dell'app",
};
