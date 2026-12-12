// The Italian-picture session of the phone, the desktop app and the web app (docs/architecture.md, Fan-made pictures on the phone and the desktop; Web app): the fan-made queue's machine (images/fan-made/run.ts) over the generated list, as
// one group (`language:it`), three files at a time, with `passMissing` and `passDamaged`: a file the bucket lacks (403 or 404) or whose bytes are not the row's (the owner replaced it) is passed over, its card keeps
// its English picture, and the run says once how many it passed. `languageQueue` is made when this module loads (no file is read and no request made); `startLanguage` runs once at launch, reads the folder, deletes
// a file the list no longer names and publishes what is held; it makes no request. Only Download and Resume fetch, and no mode, no other group's download and no launch starts this one. A held picture is published into
// the image store under `it:<key>` (`italianKey`), beside the English entry: no reader looks there yet (section 4 of the plan adds the one lookup), and Remove only withdraws the Italian entry.
import { announce } from "../../../ui/announce";
import type { Failure } from "../fan-made/keep";
import { countOf } from "../fan-made/plan";
import { createFanMade, type FanMade } from "../fan-made/run";
import { publishCachedImage, withdrawCachedImage } from "../store";
import { languagePictures } from "./available";
import { languageBackend } from "./backend";
import { ITALIAN, italianKey, queueFiles } from "./files";
import { ITALIAN_LISTED } from "./source";
import { DONE_LINE, failureLine, passedLine } from "./words";

/** The rows as the queue reads them, made once: the Storage row counts over the same array. */
export const ITALIAN_QUEUE_FILES = queueFiles(ITALIAN_LISTED);

// A run that ended by itself is said aloud once: that every picture is here, how many were passed over, or the failure that stopped it.
function say(_group: string, failure: Failure | null, passed: number): void {
  if (failure === null) announce(DONE_LINE);
  else if (failure === "missing" && passed > 0) announce(passedLine(passed));
  else announce(failureLine(failure));
}

/** The queue; null in a build that downloads no Italian picture. */
export const languageQueue: FanMade | null =
  languagePictures() && languageBackend
    ? createFanMade({
        ended: say,
        files: ITALIAN_QUEUE_FILES,
        backend: languageBackend,
        show: (file, uri) => publishCachedImage(italianKey(file.key), { uri, width: file.width, height: file.height }),
        hide: (key) => withdrawCachedImage(italianKey(key)),
        passMissing: true,
        passDamaged: true,
      })
    : null;

let started = false;

/** Reads what is on the device. Makes no request. Safe to call again. */
export function startLanguage(): void {
  if (!languageQueue || started) return;
  started = true;
  languageQueue.scan().catch((error: unknown) => console.warn(`Italian pictures were not read (${error instanceof Error ? error.message : "unknown error"})`));
}

/** Download and Resume: the run starts or goes on. */
export function downloadItalian(): void {
  void languageQueue?.start(ITALIAN);
}

/** Pause: the run is set aside. */
export function pauseItalian(): void {
  languageQueue?.pause(ITALIAN);
}

/** Remove: the files go, and the cards show their English pictures. Resolves when they are gone (the web app's Remove all waits for it). */
export function removeItalian(): Promise<void> {
  return languageQueue?.remove(ITALIAN) ?? Promise.resolve();
}

/** The bytes of the Italian pictures on the device (0 before the launch scan has read them): the web app's Storage totals count them with the other downloads. */
export function italianHeldBytes(): number {
  return languageQueue ? countOf(ITALIAN_QUEUE_FILES, ITALIAN, languageQueue.store.getState().held).heldBytes : 0;
}

/** Calls `listener` when the Italian pictures held change; the function that stops it. */
export function subscribeItalian(listener: () => void): () => void {
  return languageQueue ? languageQueue.store.subscribe(listener) : () => undefined;
}
