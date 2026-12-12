// Every area's Italian words, typed against the English table: a key missing from an area file fails typecheck there, one missing from this spread fails here.
//
// The terms every area says the same way: campaign = campagna; scenario = scenario (pl. scenari); quest = missione; deck = mazzo; encounter deck = mazzo incontri; player deck = mazzo del giocatore;
// hero = eroe; ally = alleato; attachment = aggiunta; event = evento; enemy = nemico; location = luogo; treachery = perfidia; threat = minaccia; willpower = Volontà; attack = Attacco; defense = Difesa;
// hit points = punti ferita; resource = risorsa; sphere = sfera (Comando, Tattica, Spirito, Sapienza, Neutrale); staging area = area di allestimento; round = round; phase = fase; save = salvataggio;
// backup = backup; restore = ripristina; download = scarica / download; remove = rimuovi; pause = metti in pausa; resume = riprendi; picture (a card's) = immagine; Settings = Impostazioni;
// Storage = Archiviazione; Collection = Collezione; Easy mode = Modalità facile; Nightmare = Incubo; fan-made = fan-made; booklet = libretto (pl. libretti; "Rules booklets" = libretti delle regole);
// Back = Indietro; Cancel = Annulla; Done = Fatto; Undo = Annulla mossa; feats = imprese; Response, Shadow, Forced (keywords printed on a card) stay English; the hero's and card's names stay English.
// A speed is veloce / normale / lenta; Auto stays Auto; on / off in a choice are Sì / No.
import type { en } from "../en/index.ts";
import type { WordsOf } from "../types.ts";
import { settings } from "./settings.ts";
import { settingsPages } from "./settings-pages.ts";
import { settingsStorage } from "./settings-storage.ts";

export const AREAS = { settings, settingsPages, settingsStorage } as const;
export const it: WordsOf<typeof en> = { ...settings, ...settingsPages, ...settingsStorage };
