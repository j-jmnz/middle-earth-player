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

/** The words that differ by language, said once: its own name on the Storage row, the thing a Remove takes away, and what a screen reader hears when a run ends. */
export const LANGUAGE_WORDS: Record<LanguageCode, { name: (w: Words) => string; thing: (w: Words) => string; done: (w: Words) => string; passed: (w: Words, count: number) => string }> = {
  it: { name: (w) => w.languageItalianName, thing: (w) => w.removeThingItalian, done: (w) => w.spokenDoneItalian, passed: (w, count) => w.spokenPassedItalian({ count }) },
  es: { name: (w) => w.languageSpanishName, thing: (w) => w.removeThingSpanish, done: (w) => w.spokenDoneSpanish, passed: (w, count) => w.spokenPassedSpanish({ count }) },
  de: { name: (w) => w.languageGermanName, thing: (w) => w.removeThingGerman, done: (w) => w.spokenDoneGerman, passed: (w, count) => w.spokenPassedGerman({ count }) },
};

/** What a screen reader hears when a language's run ends with every picture here. */
export const doneLine = (code: LanguageCode, w: Words = wordsNow()): string => LANGUAGE_WORDS[code].done(w);

/** What a screen reader hears once when a run ends with some pictures passed over: the rest are here. */
export const passedLine = (code: LanguageCode, count: number, w: Words = wordsNow()): string => LANGUAGE_WORDS[code].passed(w, count);
