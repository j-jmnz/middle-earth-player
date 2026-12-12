// The campaign setup's words in Italian, typed against en/campaign.ts. Campaign, hero and card names stay English inside the sentences.
import type { campaign as english } from "../en/campaign.ts";
import type { WordsOf } from "../types.ts";

export const campaign: WordsOf<typeof english> = {
  setupNotPlayable: "Questa campagna non è ancora giocabile.",
  setupEyebrow: (scenarios: string) => `Campagna · ${scenarios}`,
  setupLock: "Non si può cambiare dopo.",
  setupStart: "Inizia la campagna",
  setupStartLabel: (name: string, scenarios: string, seats: string) => `Inizia ${name}, ${scenarios}, ${seats}`,
  setupPlayers: "Giocatori",
  setupPlayersLabel: (name: string) => `Giocatori per ${name}`,
  setupSeatLabel: (seats: string, name: string) => `${seats}, ${name}`,
  setupContinueSeats: (seats: string) => `${seats}, come nella campagna finita.`,

  setupContinueTitle: "Continua la saga",
  setupContinueRotk: "Eroi, eroi caduti, penalità di minaccia (tua e di ogni giocatore), la riserva, i prigionieri, le note e i nemici sotto The Black Gate passano dalla campagna finita. Quella campagna resta com'è.",
  setupContinueNote: "Passano dalla campagna finita gli eroi, gli eroi caduti, la penalità di minaccia, la riserva, i prigionieri e le note. La campagna finita resta com'è.",
  setupContinueGroup: (name: string) => `Continua la saga in ${name}`,
  setupContinueNewLabel: (name: string) => `Inizia una nuova saga, ${name}`,
  setupContinueNew: "Inizia una nuova saga",
  setupContinueNewNote: "Un diario nuovo, senza eroi né prigionieri riportati.",
  setupChoiceLabel: (label: string, source: string, words: string) => `${label}, ${source}: ${words}`,

  setupCarryTitle: "Porta da una campagna finita",
  setupCarryNote: "Le carte entrano nella riserva di questa campagna al primo scenario.",
  setupCarryGroup: (name: string) => `Carte riportate per ${name}`,
  setupCarryNoneLabel: (name: string) => `Non portare nulla, ${name}`,
  setupCarryNone: "Non portare nulla",
  carryFinished: (date: string) => `finita il ${date}`,
  carryScore: (score: number) => `punteggio ${score}`,
  dateLocale: "it-IT",

  tileNoRoom: "Non c'è spazio per le immagini",
  tilePictures: (percent: number) => `Immagini ${percent}%`,
  tilePicturesStopped: (percent: number) => `Immagini ${percent}%, ferme`,
  setupPicturesTitle: "Immagini",
  setupPicturesFirstReady: "Primi scenari pronti offline",
  setupPicturesNotYet: "Non ancora scaricate.",
  setupPicturesShare: (percent: number) => `${percent}% su questo dispositivo`,
  setupPicturesShareStopped: (percent: number) => `${percent}% su questo dispositivo, ferme`,
  setupPicturesWaits: (share: string) => `${share}. Il download aspetta la rete.`,
  setupPicturesStop: "Ferma",
  setupPicturesStopLabel: (name: string) => `Ferma il download delle immagini di ${name}`,
  setupPicturesDownloadLabel: (name: string) => `Scarica le immagini di ${name}`,
};
