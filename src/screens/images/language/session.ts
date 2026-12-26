// The language-picture session of the phone, the desktop app and the web app (docs/architecture.md, Language pictures on every platform): the fan-made queue's machine (images/fan-made/run.ts) over the generated lists of the
// languages this build offers (available.ts), one group each (`language:it`, `language:es`, `language:de`), three files at a time, with `passMissing` and `passDamaged`: a file the server lacks (404, or 403 on the Italian
// bucket) or whose bytes are not the row's (the owner replaced it) is passed over, its card keeps its English picture, and the run says once how many it passed. One queue holds every language, over one backend that routes
// a hash to its language's folder (combine.ts). `languageQueue` is made when this module loads (no file is read and no request made); `startLanguage` runs once at launch, reads the folders, deletes a file no list names
// and publishes what is held; it makes no request. Only Download and Resume fetch, and no mode, no other group's download and no launch starts one. A held picture is published into the image store under
// `<language>:<key>` (`languageKey`), beside the English entry: every reader looks there through the one lookup (images/lookup.ts), and Remove only withdraws that language's entries.
import { announce } from "../../../ui/announce";
import { tableSettings } from "../../../ui/table-settings";
import type { PictureLanguage } from "../../../ui/words/languages";
import type { Failure } from "../fan-made/keep";
import { countOf } from "../fan-made/plan";
import { createFanMade, type Backend, type FanMade, type FanMadeState } from "../fan-made/run";
import { publishCachedImage, touchImages, withdrawCachedImage } from "../store";
import { languagePictures, offeredLanguages } from "./available";
import { languageBackends } from "./backend";
import { combineBackends } from "./combine";
import { groupOf, languageKey, languageOfGroup, queueFiles, type LanguageCode } from "./files";
import { LISTED } from "./source";
import { doneLine, failureLine, passedLine } from "./words";

/** The languages this queue holds, in the Storage page's order. */
export const QUEUE_LANGUAGES: readonly LanguageCode[] = offeredLanguages();

/** The rows as the queue reads them, made once: the Storage rows count over the same array. */
export const QUEUE_FILES = QUEUE_LANGUAGES.flatMap((code) => queueFiles(LISTED[code], code));

// A run that ended by itself is said aloud once: that every picture is here, how many were passed over, or the failure that stopped it.
function say(group: string, failure: Failure | null, passed: number): void {
  const code = languageOfGroup(group) ?? "it";
  if (failure === null) announce(doneLine(code));
  else if (failure === "missing" && passed > 0) announce(passedLine(code, passed));
  else announce(failureLine(failure));
}

function backendOver(): Backend | null {
  const parts = QUEUE_LANGUAGES.flatMap((code) => {
    const backend = languageBackends[code];
    return backend ? [{ backend, listed: new Set(LISTED[code].map((file) => file.sha256)) }] : [];
  });
  return parts.length > 0 ? combineBackends(parts) : null;
}

// The language of a published row: its group names it.
const codeOf = (publisher: string): LanguageCode => languageOfGroup(publisher) ?? "it";

const backend = backendOver();

/** The queue; null in a build that downloads no language's pictures. */
export const languageQueue: FanMade | null =
  languagePictures() && backend
    ? createFanMade({
        ended: say,
        files: QUEUE_FILES,
        backend,
        show: (file, uri) => publishCachedImage(languageKey(codeOf(file.publisher), file.key), { uri, width: file.width, height: file.height }),
        hide: (key, publisher) => withdrawCachedImage(languageKey(codeOf(publisher), key)),
        passMissing: true,
        passDamaged: true,
      })
    : null;

let started = false;

/** Reads what is on the device, and has the table draw its cards again when the player chooses another picture language. Makes no request. Safe to call again. */
export function startLanguage(): void {
  if (!languageQueue || started) return;
  started = true;
  tableSettings.subscribe((state, previous) => {
    if (state.settings.pictureLanguage !== previous.settings.pictureLanguage) touchImages();
  });
  languageQueue.scan().catch((error: unknown) => console.warn(`Language pictures were not read (${error instanceof Error ? error.message : "unknown error"})`));
}

/** The language the cards show their pictures in: the player's choice, else the first language with a picture on the device, else English. */
export function shownPictureLanguage(chosen: PictureLanguage | null, held: FanMadeState["held"]): PictureLanguage {
  // A choice this build has no list for draws no picture of its own, so the cards show English.
  if (chosen !== null && chosen !== "en" && !QUEUE_LANGUAGES.includes(chosen)) return "en";
  return chosen ?? QUEUE_LANGUAGES.find((code) => countOf(QUEUE_FILES, groupOf(code), held).held > 0) ?? "en";
}

/** The player's choice of the language of the card pictures. It downloads nothing: a card with no picture of that language on the device shows the English one. */
export function choosePictureLanguage(pictureLanguage: PictureLanguage): void {
  tableSettings.getState().update({ pictureLanguage });
}

/** Download: the language's run starts, and the cards show that language. */
export function downloadLanguage(code: LanguageCode): void {
  choosePictureLanguage(code);
  resumeLanguage(code);
}

/** Resume: the language's run goes on; the choice stays as the player left it. */
export function resumeLanguage(code: LanguageCode): void {
  void languageQueue?.start(groupOf(code));
}

/** Pause: the language's run is set aside. */
export function pauseLanguage(code: LanguageCode): void {
  languageQueue?.pause(groupOf(code));
}

/** Remove: the language's files go, and where the cards showed that language they show their English pictures. Resolves when they are gone. */
export function removeLanguage(code: LanguageCode): Promise<void> {
  if (languageQueue && shownPictureLanguage(tableSettings.getState().settings.pictureLanguage, languageQueue.store.getState().held) === code) choosePictureLanguage("en");
  return languageQueue?.remove(groupOf(code)) ?? Promise.resolve();
}

/** Remove all of the web app's Storage page: every language's files go. Resolves when they are gone. */
export async function removeLanguages(): Promise<void> {
  for (const code of QUEUE_LANGUAGES) await removeLanguage(code);
}

/** The bytes of the language pictures on the device (0 before the launch scan has read them): the web app's Storage totals count them with the other downloads. */
export function languageHeldBytes(): number {
  return languageQueue ? QUEUE_LANGUAGES.reduce((total, code) => total + countOf(QUEUE_FILES, groupOf(code), languageQueue.store.getState().held).heldBytes, 0) : 0;
}

/** Calls `listener` when the language pictures held change; the function that stops it. */
export function subscribeLanguage(listener: () => void): () => void {
  return languageQueue ? languageQueue.store.subscribe(listener) : () => undefined;
}
