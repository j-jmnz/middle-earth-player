// The words of the Italian picture downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device): the section, its two rows and the lines a run leaves.
import type { Failure } from "../fan-made/keep";
import { wordsNow, type Words } from "../../../ui/words";

/** The line under the Italiano row after a download stopped: what happened and what the player can do. A card the server lacks keeps its English picture. A render passes the table it reads (`w`). */
export function failureLine(failure: Failure, w: Words = wordsNow()): string {
  if (failure === "offline") return w.failureOfflineServer;
  if (failure === "missing") return w.failureMissingLanguage;
  if (failure === "damaged") return w.failureDamaged;
  return failure === "no-room" ? w.noRoomLine : w.failureFailed;
}

/** What a screen reader hears when a run ends with every picture here. */
export const doneLine = (w: Words = wordsNow()): string => w.spokenDoneItalian;

/** What a screen reader hears once when a run ends with some pictures passed over: the rest are here. */
export const passedLine = (count: number, w: Words = wordsNow()): string => w.spokenPassedItalian({ count });
