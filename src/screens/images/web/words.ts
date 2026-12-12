// The words of the web app's picture screens (docs/design-system.md, Pictures on this device). Short and plain; the three modes are the three answers to the first-launch question.
import { namesWords } from "../../data/fan-made";
import { sizeWords } from "../storage/plan";
import { wordsNow, type Words } from "../../../ui/words";
import type { Mode, Which } from "./state";
import { groupOffered } from "./which";

/** The three answers as the first-launch sheet's buttons say them (`w.askTitle`, `w.askSentence` and `w.askQuestion` are the sheet's own lines). */
export const modeLabel = (w: Words): Record<Mode, string> => ({ play: w.modeLabelPlay, everything: w.modeLabelEverything, ask: w.modeLabelAsk });

/** The same three as Storage's What to download says them (`modeShort`): the row is the pictures', the music's and the booklets'. */
export const modeShort = (w: Words): Record<Mode, string> => ({ play: w.modeShortPlay, everything: w.modeShortEverything, ask: w.modeShortAsk });

/** A mode's note under Storage's What to download and the first-launch sheet; `bytes` is what everything weighs, null while it is not known. A render passes the table it reads (`w`). */
export function modeNote(mode: Mode, bytes: number | null, w: Words = wordsNow()): string {
  if (mode === "play") return w.modeNotePlay;
  if (mode === "everything") return w.modeNoteEverything(bytes ? sizeWords(bytes, w) : "");
  return w.modeNoteAsk;
}

// --- Which pictures (the first-launch sheet and Settings, Storage): official, both, or fan-made ---
/** The three answers, the same on the sheet and under Storage's Which pictures. */
export const whichShort = (w: Words): Record<Which, string> => ({ official: w.whichShortOfficial, both: w.whichShortBoth, "fan-made": w.whichShortFanMade });

/** The note under the three answers, which changes with the pick (the sheet and Storage say it alike). `names` are the publishers the build lists pictures of and `bytes` what their pictures weigh (0 while the sizes are not loaded). */
export function whichNote(which: Which, names: readonly string[], bytes: number, w: Words = wordsNow()): string {
  if (which === "official") return w.whichNoteOfficial;
  if (which === "both") return w.whichNoteBoth(namesWords(names, w.listAnd), bytes > 0 ? sizeWords(bytes, w) : "");
  return w.whichNoteFanMade;
}

/** Why a campaign row has no Download, said in its size line; null while it has one (which.ts, `groupOffered`). A publisher with no set on in the Collection is the last case. */
export function noDownloadLine(origin: string | null, which: Which, on: ReadonlySet<string>, w: Words = wordsNow()): string | null {
  if (groupOffered(origin, which, on)) return null;
  if (origin === null) return w.noDownloadDeck;
  if (which === "official") return w.noDownloadOfficial;
  return w.noDownloadNoSet;
}

/** Whether the row's only reason for no Download is that no set of its publisher is on in the Collection (its row then offers Open Collection). */
export function needsSetOn(origin: string | null, which: Which, on: ReadonlySet<string>): boolean {
  return origin !== null && which !== "official" && !on.has(origin);
}

// --- Storage (settings/web/storage-page.tsx) ---
export function removeAllLine(bytes: number, w: Words = wordsNow()): string {
  return w.storageRemoveAllLine(bytes === 0 ? "" : sizeWords(bytes, w));
}
