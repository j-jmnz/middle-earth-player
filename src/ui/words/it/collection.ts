// The Collection's words in Italian, typed against en/collection.ts. Cycle, pack and publisher names stay as the data gives them.
import type { collection as english } from "../en/collection.ts";
import { plural, type WordsOf } from "../types.ts";

export const collection: WordsOf<typeof english> = {
  coTitle: "Collezione",
  coIntro: "Attiva ciò che possiedi: il pool di carte e il costruttore di mazzi mostreranno solo quelle carte.",
  coIntroFan: "Attiva i set fan-made che giochi per aggiungerli al costruttore di mazzi e ai download delle immagini.",
  coAll: "Tutto",
  coNone: "Niente",
  coLocale: "it-IT",
  coCards: (formatted: string, count: number) => `${formatted} ${plural(count, "carta", "carte")}`,
  coSomePacks: (owned: number, total: number) => `${owned} di ${total} pacchetti`,
  coPacksDetail: (count: number, detail: string) => `${count} pacchetti, ${detail}`,
  coPacks: (count: number) => `${count} pacchetti`,
  coEverythingOwned: (cards: string) => `Tutto posseduto · ${cards}`,
  coOfCards: (owned: string, cards: string) => `${owned} di ${cards}`,
  coMoreTitles: (count: number) => `altre ${count}`,
  coNotOwnedNote: (count: number, list: string) => `${count === 1 ? "1 carta non è" : `${count} carte non sono`} nella tua collezione: ${list}.`,
  coSetOff: "Set disattivato",
  coNotOwned: "Non posseduta",
  coPlayerCardsOf: (box: string) => `Carte del giocatore di ${box}`,
  coPlayerCards: "Carte del giocatore",
  coVersion: (version: string) => `Versione ${version}`,
  coNoneOn: "Nessun set fan-made attivo",
  coTheSetOn: "Il set fan-made è attivo",
  coEverySetOn: "Ogni set fan-made è attivo",
  coSetsOn: (on: number, sets: number) => `${on} di ${sets} set attivi`,
};
