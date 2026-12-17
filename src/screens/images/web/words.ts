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
  if (mode === "everything") return w.modeNoteEverything({ size: bytes ? sizeWords(bytes, w) : null });
  return w.modeNoteAsk;
}

// --- Which pictures (the first-launch sheet and Settings, Storage): official, both, or fan-made ---
/** The three answers, the same on the sheet and under Storage's Which pictures. */
export const whichShort = (w: Words): Record<Which, string> => ({ official: w.whichShortOfficial, both: w.whichShortBoth, "fan-made": w.whichShortFanMade });

/** The note under the three answers, which changes with the pick (the sheet and Storage say it alike). `names` are the publishers the build lists pictures of and `bytes` what their pictures weigh (0 while the sizes are not loaded). */
export function whichNote(which: Which, names: readonly string[], bytes: number, w: Words = wordsNow()): string {
  if (which === "official") return w.whichNoteOfficial;
  if (which === "both") return w.whichNoteBoth({ names: namesWords(names, w.listAnd), more: bytes > 0 ? sizeWords(bytes, w) : null });
  return w.whichNoteFanMade;
}

/** Why a campaign row has no Download, said in its size line; null while it has one (which.ts, `groupOffered`). Only an official campaign under Fan-made has none. */
export function noDownloadLine(origin: string | null, which: Which, w: Words = wordsNow()): string | null {
  return groupOffered(origin, which) ? null : w.noDownloadDeck;
}

// --- Storage (settings/web/storage-page.tsx) ---
export function removeAllLine(bytes: number, w: Words = wordsNow()): string {
  return w.storageRemoveAllLine({ size: bytes === 0 ? null : sizeWords(bytes, w) });
}
