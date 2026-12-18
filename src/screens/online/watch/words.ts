import { wordsNow, type Words } from "../../../ui/words";

export const spectatorCount = (count: number, w: Words = wordsNow()): string => w.onWtSpectatorCount({ count });
export const viewArea = (name: string, w: Words = wordsNow()): string => w.onWtViewArea({ name });
export const spectatorsRow = (count: number, on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsRow({ count, on });
export const removeSpectatorArmed = (name: string, w: Words = wordsNow()): string => w.onWtRemoveSpectatorArmed({ name });
export const removeSpectatorNote = (name: string, w: Words = wordsNow()): string => w.onWtRemoveSpectatorNote({ name });
export const removeSpectatorHint = (name: string, w: Words = wordsNow()): string => w.onWtRemoveSpectatorHint({ name });
export const spectatorsHelp = (on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsHelp({ on });
export const spectatorsAsked = (name: string, on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsAsked({ name, on });
export const spectatorsAskedNote = (on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsAskedNote({ on });
export const spectatorsWaiting = (name: string, on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsWaiting({ name, on });
export const spectatorsKeep = (on: boolean, w: Words = wordsNow()): string => w.onWtSpectatorsKeep({ on });
