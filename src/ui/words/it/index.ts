// Every area's Italian words, typed against the English table: a key missing from an area file fails typecheck there, one missing from this spread fails here.
//
// The terms every area says the same way: campaign = campagna; scenario = scenario (pl. scenari); quest = missione; deck = mazzo; encounter deck = mazzo incontri; player deck = mazzo del giocatore;
// hero = eroe; ally = alleato; attachment = aggiunta; event = evento; enemy = nemico; location = luogo; treachery = perfidia; threat = minaccia; willpower = Volontà; attack = Attacco; defense = Difesa;
// hit points = punti ferita; resource = risorsa; sphere = sfera (Comando, Tattica, Spirito, Sapienza, Neutrale); staging area = area di allestimento; round = round; phase = fase; save = salvataggio;
// backup = backup; restore = ripristina; download = scarica / download; remove = rimuovi; pause = metti in pausa; resume = riprendi; picture (a card's) = immagine; Settings = Impostazioni;
// Storage = Archiviazione; Collection = Collezione; Easy mode = Modalità facile; Nightmare = Incubo; fan-made = fan-made; booklet = libretto (pl. libretti; "Rules booklets" = libretti delle regole);
// Back = Indietro; Cancel = Annulla; Done = Fatto; Undo = Annulla mossa; feats = imprese; Response, Shadow, Forced (keywords printed on a card) stay English; the hero's and card's names stay English.
// A speed is veloce / normale / lenta; Auto stays Auto; on / off in a choice are Sì / No.
// Online save = salvataggio online; sign in / sign out = accedi / esci; upload / get (the online save) = carica / scarica; sync = sincronizzazione; game (a played game) = partita; tab = scheda; Home Screen =
// schermata Home; release = release; a device or a computer is questo dispositivo / questo computer; the in-app browser screens say Safari, Chrome and an app's name as they are.
// Campaign log = diario della campagna; History = Storico; feats = imprese; Fellowship = Compagnia; resume (a game) = riprendi; playthrough (a started campaign) = partita; Coming later / Coming soon = In arrivo / Prossimamente;
// Stage (of a quest) = tappa (fase is only a round phase); Score (a tile's label) = Punti and Victory points = PV (a longer word is cut on a narrow phone); Victory / Defeat (the outcome title) = Vinto / Perso, The end = Fine, for the same reason;
// Seat (a player's place) = giocatore; Deal (a scenario) = distribuisci; Path (the campaign path) = percorso; Table = tavolo; Standalone (a game outside a campaign) = indipendente; the traits Adaptation, Ring-bearer and the words boon / burden / Campaign Pool stay English.
// True solo = Solitario; Two-handed = A due mani; fold / unfold (a section) = chiudi / apri; Source (Official / Fan-made) = Fonte (Ufficiali / Fan-made, as the Storage rows say it).
// Side deck = mazzo di scorta (the mark on a card: Scorta); pool = pool; stats = Costo, Minaccia, Volontà, Attacco, Difesa, Punti ferita, Ingaggio, Punti missione; MotK heroes = Eroi MotK; loot = bottino; pack = pacchetto; cycle = ciclo.
// Table chrome: Log (this round's) = Registro; Pauses = Pause; Set aside = Messe da parte; Setup card = Carta di preparazione; Resign = Arrenditi; the phases = Risorse, Pianificazione, Missione, Viaggio, Incontri, Combattimento, Ripristino;
// Feats screens: achievement (a booklet's printed line) = traguardo (pl. traguardi; "done" = fatto / fatti); a feat family: Stone = Pietra, Silver = Argento, Gold = Oro, Slayer = Caccia, Kindred = Stirpi; Earned / Not earned (a feat) = Ottenuta / Da ottenere;
// Share = Condividi; Post (the card size) and Story stay English; Look (the card's) = Aspetto, Size = Formato; the traits on a feat (Orc, Dwarf, Rohan, Nazgûl) and the names of cards stay English inside the sentence.
// Pass = Passa; Done = Fatto; Confirm = Conferma; Skip to = Salta a; Victory display = Area vittoria; Not applied = Non applicato; Side A / B = Lato A / B.
// Spend XP and the path: box (an XP box on the campaign sheet) = casella (pl. caselle); scalable / upgradable = scalabile / potenziabile; Replay = Rigioca; Spend = Spendi; tokens = segnalini ("Resource tokens" = segnalini risorsa);
// the sheet's own headings (Pool, XP, Treasures, Beldis, Burden) and the printed dials Life and Pursuit stay English; booklet reader: Previous / Next = Indietro / Avanti, Zoom out / in = Zoom − / Zoom +; Island Map = Mappa dell'isola.
// Spoken lines (accessibility labels and hints): Back to X = Torna a X; Show card = Mostra la carta; Hold to = Tieni premuto: ...; Tap again = Tocca di nuovo; Opens ... = Apre ...; Closes ... = Chiudi ...; a run (a played game) = partita; Resign (spoken) = Arrenditi.
import type { en } from "../en/index.ts";
import type { WordsOf } from "../types.ts";
import { settings } from "./settings.ts";
import { settingsPages } from "./settings-pages.ts";
import { settingsStorage } from "./settings-storage.ts";
import { sheets } from "./sheets.ts";
import { browser } from "./browser.ts";
import { update } from "./update.ts";
import { account } from "./account.ts";
import { home } from "./home.ts";
import { campaign } from "./campaign.ts";
import { briefing } from "./briefing.ts";
import { log } from "./log.ts";
import { resolution } from "./resolution.ts";
import { history } from "./history.ts";
import { deck } from "./deck.ts";
import { deckList } from "./deck-list.ts";
import { collection } from "./collection.ts";
import { cards } from "./cards.ts";
import { rules } from "./rules.ts";
import { table } from "./table.ts";
import { stale } from "./stale.ts";
import { shortcuts } from "./shortcuts.ts";
import { pauses } from "./pauses.ts";
import { dock } from "./dock.ts";
import { featsScreens } from "./feats-screens.ts";
import { featsShare } from "./feats-share.ts";
import { featsTexts } from "./feats-texts.ts";
import { spoken1 } from "./spoken-1.ts";
import { spoken2 } from "./spoken-2.ts";
import { xpPath } from "./xp-path.ts";
import { reader } from "./reader.ts";
import { tableMore } from "./table-more.ts";
import { choice } from "./choice.ts";

import { online } from "./online.ts";
import { onlineChat } from "./online-chat.ts";
import { onlinePublic } from "./online-public.ts";
import { onlineRooms } from "./online-rooms.ts";
import { onlineAfter } from "./online-after.ts";
import { profile } from "./profile.ts";
import { stats } from "./stats.ts";
export const AREAS = { stats, profile, onlineAfter, onlineRooms, onlinePublic, onlineChat, online, settings, settingsPages, settingsStorage, sheets, browser, update, account, home, campaign, briefing, log, resolution, history, deck, deckList, collection, cards, rules, table, stale, shortcuts, pauses, dock, featsScreens, featsShare, featsTexts, spoken1, spoken2, xpPath, reader, tableMore, choice } as const;
export const it: WordsOf<typeof en> = { ...online, ...onlineChat, ...onlinePublic, ...onlineRooms, ...onlineAfter, ...profile, ...stats, ...settings, ...settingsPages, ...settingsStorage, ...sheets, ...browser, ...update, ...account, ...home, ...campaign, ...briefing, ...log, ...resolution, ...history, ...deck, ...deckList, ...collection, ...cards, ...rules, ...table, ...stale, ...shortcuts, ...pauses, ...dock, ...featsScreens, ...featsShare, ...featsTexts, ...spoken1, ...spoken2, ...xpPath, ...reader, ...tableMore, ...choice };
