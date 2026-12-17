// The words of the language-picture downloads on the Storage page of the phone, the desktop and the web app (docs/design-system.md, Pictures on this device): the lines a run leaves.
import type { Failure } from "../fan-made/keep";
import { wordsNow, type Words } from "../../../ui/words";
import type { LanguageCode } from "./files";

/** The line under a language's row after a download stopped: what happened and what the player can do. A card the server lacks keeps its English picture. A render passes the table it reads (`w`). */
export function failureLine(failure: Failure, w: Words = wordsNow()): string {
  if (failure === "offline") return w.failureOfflineServer;
  if (failure === "missing") return w.failureMissingLanguage;
  if (failure === "damaged") return w.failureDamaged;
  return failure === "no-room" ? w.noRoomLine : w.failureFailed;
}

/** What a screen reader hears when a language's run ends with every picture here. */
export const doneLine = (code: LanguageCode, w: Words = wordsNow()): string => (code === "es" ? w.spokenDoneSpanish : code === "de" ? w.spokenDoneGerman : w.spokenDoneItalian);

/** What a screen reader hears once when a run ends with some pictures passed over: the rest are here. */
export const passedLine = (code: LanguageCode, count: number, w: Words = wordsNow()): string =>
  code === "es" ? w.spokenPassedSpanish({ count }) : code === "de" ? w.spokenPassedGerman({ count }) : w.spokenPassedItalian({ count });
