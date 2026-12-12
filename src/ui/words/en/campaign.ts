// The campaign setup's words in English (docs/design-system.md, Campaign setup): the banner, the seat count, the carry-over of a finished playthrough and Start, and the lines that say where a
// campaign's pictures are (the hub's tile and the setup's Pictures section). Campaign names, hero names and card names stay as the data gives them. The Italian entry is in it/campaign.ts.
import type { Word } from "../types.ts";

export const campaign = {
  setupNotPlayable: "This campaign is not playable yet.",
  setupEyebrow: (scenarios: string) => `Campaign · ${scenarios}`,
  setupLock: "Can't be changed later.",
  setupStart: "Start campaign",
  setupStartLabel: (name: string, scenarios: string, seats: string) => `Start ${name}, ${scenarios}, ${seats}`,
  setupPlayers: "Players",
  setupPlayersLabel: (name: string) => `Players for ${name}`,
  setupSeatLabel: (seats: string, name: string) => `${seats}, ${name}`,
  setupContinueSeats: (seats: string) => `${seats}, as in the finished campaign.`,

  // Continue the saga: a save of the box before this one.
  setupContinueTitle: "Continue the saga",
  setupContinueRotk: "Heroes, fallen heroes, threat penalties (yours and each player's), the pool, captives, notes and the enemies under The Black Gate carry over from the finished campaign. That campaign stays as it is.",
  setupContinueNote: "A finished campaign's heroes, fallen heroes, threat penalty, pool, captives and notes carry over. The finished campaign stays as it is.",
  setupContinueGroup: (name: string) => `Continue the saga in ${name}`,
  setupContinueNewLabel: (name: string) => `Start a new saga, ${name}`,
  setupContinueNew: "Start a new saga",
  setupContinueNewNote: "A fresh log with no heroes or captives carried over.",
  setupChoiceLabel: (label: string, source: string, words: string) => `${label}, ${source}: ${words}`,

  // Carry over the cards of a finished campaign.
  setupCarryTitle: "Carry over from a finished campaign",
  setupCarryNote: "The cards join this campaign's pool at its first scenario.",
  setupCarryGroup: (name: string) => `Carry-over for ${name}`,
  setupCarryNoneLabel: (name: string) => `Carry nothing over, ${name}`,
  setupCarryNone: "Carry nothing over",
  carryFinished: (date: string) => `finished ${date}`,
  carryScore: (score: number) => `score ${score}`,
  dateLocale: "en-GB",

  // Where a campaign's pictures are: the hub's tile (web app) and the setup's Pictures section.
  tileNoRoom: "No room for the pictures",
  tilePictures: (percent: number) => `Pictures ${percent}%`,
  tilePicturesStopped: (percent: number) => `Pictures ${percent}%, stopped`,
  setupPicturesTitle: "Pictures",
  setupPicturesFirstReady: "First scenarios ready offline",
  setupPicturesNotYet: "Not downloaded yet.",
  setupPicturesShare: (percent: number) => `${percent}% on this device`,
  setupPicturesShareStopped: (percent: number) => `${percent}% on this device, stopped`,
  setupPicturesWaits: (share: string) => `${share}. The download waits for the network.`,
  setupPicturesStop: "Stop",
  setupPicturesStopLabel: (name: string) => `Stop downloading the pictures of ${name}`,
  setupPicturesDownloadLabel: (name: string) => `Download the pictures of ${name}`,
} satisfies Record<string, Word>;
