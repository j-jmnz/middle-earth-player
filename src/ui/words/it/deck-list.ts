// The deck list's and the RingsDB import's words in Italian, typed against en/deck-list.ts.
import type { deckList as english } from "../en/deck-list.ts";
import { plural, type WordsOf } from "../types.ts";

export const deckList: WordsOf<typeof english> = {
  dlSearch: "Cerca",
  dlStatusAll: "Tutti",
  dlStatusReady: "Pronti",
  dlStatusNotReady: "Non pronti",
  dlOfficialOnly: "Solo ufficiali",
  dlWithFanMade: "Con fan-made",
  dlViewCards: "Carte",
  dlViewList: "Elenco",
  dlFavourites: "Preferiti",
  dlOtherDecks: "Altri mazzi",
  dlShownOf: (shown: number, total: number) => `${shown} di ${total} mazzi`,

  dlFilterDecks: "Filtra i mazzi",
  dlCloseFilter: "Chiudi il filtro",
  dlThreatAtLeast: "Minaccia iniziale, minimo",
  dlThreatAtMost: "Minaccia iniziale, massimo",
  dlHeroTrait: "Tratto dell'eroe",
  dlAny: "Qualsiasi",
  dlAppliedOnly: "Solo applicate",
  dlAppliedOnlyDetail: "Solo mazzi in cui l'app applica ogni carta",

  dlRingsDbField: "URL RingsDB o ID della lista",
  dlImporting: "Importazione da RingsDB…",
  dlImported: (name: string) => `Importato ${name}`,
  dlImportedDropped: (name: string, dropped: string) => `Importato ${name}. ${dropped}`,
  dlNotRingsDb: "Non è un mazzo né una lista di RingsDB.",
  dlUnreadable: "Impossibile leggere quella lista.",
  dlPrivateDeck: "Quel mazzo non è condiviso. Il suo proprietario deve attivare Condividi i miei mazzi nelle impostazioni del suo account RingsDB.",
  dlMissingDeck: "RingsDB non ha nessun mazzo con quel numero.",
  dlDeckLimitOne: "Il limite del mazzo è 1.",
  dlNoAnswer: "RingsDB non ha risposto. Controlla la connessione e riprova.",
  dlCouldntSend: (kind: "deck" | "decklist", status: number) => `RingsDB non ha potuto inviare ${kind === "deck" ? "quel mazzo" : "quella lista"} (errore ${status}). Riprova più tardi.`,
  dlNoDecklist: "RingsDB non ha nessuna lista pubblicata con quel numero.",
  dlWontSend: "RingsDB non invia quel mazzo. Controlla che il link porti a un tuo mazzo e che Condividi i miei mazzi sia attivo e salvato nelle impostazioni del tuo account RingsDB.",
  dlDroppedCount: (count: number) => `Scartate ${count} ${plural(count, "carta", "carte")}.`,
  dlDroppedNamed: (list: string) => `Scartate: ${list}.`,
  dlDroppedNamedMore: (list: string, more: number) => `Scartate: ${list} e altre ${more} ${plural(more, "carta", "carte")}.`,
  dlNotAppliedOf: (off: number, total: number) => `${off} di ${total} carte con testo non applicato`,
};
