// The words of the screens that replace the web app, in Italian, typed against en/browser.ts.
import type { browser as english } from "../en/browser.ts";
import type { WordsOf } from "../types.ts";

export const browser: WordsOf<typeof english> = {
  browserYours: "il tuo browser",
  inAppTitleOther: "Apri nel tuo browser",
  inAppTitleIn: (browser: string) => `Apri in ${browser}`,
  inAppWhereAnother: "dentro un'altra app",
  inAppWhere: (app: string) => `dentro ${app}`,
  inAppSentence: (where: string) => `Questa pagina è aperta ${where}. I browser integrati nelle app possono far perdere le tue partite, quindi qui l'app non parte.`,
  inAppIosMenu: "Apri il pulsante Condividi o il menu ••• di questa pagina.",
  inAppIosChoose: "Scegli Apri in Safari.",
  inAppIosCopy: "Se non c'è, copia l'indirizzo qui sotto in Safari.",
  inAppAndroidMenu: "Apri il menu ⋮ o ••• di questa pagina.",
  inAppAndroidChoose: "Scegli Apri in Chrome, oppure Apri nel browser.",
  inAppAndroidCopy: "Se non c'è, copia l'indirizzo qui sotto in Chrome.",
  inAppOtherMenu: "Apri il menu di questa pagina.",
  inAppOtherChoose: "Scegli Apri nel browser.",
  inAppOtherCopy: "Se non c'è, copia l'indirizzo qui sotto nel tuo browser.",
  cannotRunTitle: "Questo browser non può usare l'app",
  cannotRunSentence: "Apri questo indirizzo in Safari o Chrome.",
  cannotRunPrivate: "Apri questo indirizzo in una finestra normale, non privata.",
  cannotRunUpdateIos: "Aggiorna il tuo iPhone o iPad, poi apri questo indirizzo in Safari.",
  cannotRunMissing: (list: string) => `Qui manca: ${list}.`,
  copyAddress: "Copia indirizzo",
  copyDone: "Indirizzo copiato",
  copyFailed: "Impossibile copiare. Tieni premuto sull'indirizzo per copiarlo.",

  otherTabTitle: "L'app è aperta in un'altra scheda",
  otherTabOnlyOne: "Solo una scheda o finestra alla volta può usare le tue partite.",
  otherTabClose: "Chiudi questa e torna all'altra. Se hai già chiuso l'altra, questa pagina apre l'app tra un attimo.",
  otherTabRetry: "Riprova",
  databaseTitlePhone: "Database",
  databaseTitle: "I tuoi salvataggi",
  databaseCouldNot: "Non è stato possibile leggere i tuoi salvataggi.",
  databaseNothingChanged: "Non è stato modificato nulla. Riprova tra un momento.",
  databaseRetry: "Riprova",
};
