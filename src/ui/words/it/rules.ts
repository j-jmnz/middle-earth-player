// The Rules screen's chrome in Italian, typed against en/rules.ts. The rules text stays English.
import type { rules as english } from "../en/rules.ts";
import type { WordsOf } from "../types.ts";

export const rules: WordsOf<typeof english> = {
  ruBooks: "Libretti",
  ruBooksDetail: "Libretti delle regole e delle campagne",
  ruFanMadeSheets: "Schede regole fan-made",
  ruGlossary: "Glossario",
  ruSearch: "Cerca nelle regole",
  ruNoMatch: "Nessuna regola corrisponde.",
  ruChoose: "Scegli una regola per leggerla qui.",
  ruOpenInBook: (page: number) => `Apri nel libretto · pagina ${page}`,
  ruSeeAlso: "Vedi anche",
  ruRule: "Regola",
  ruMissingId: (id: string) => `La regola ${id} non è nel glossario.`,
  ruMissing: "Quella regola non è nel glossario.",
};
