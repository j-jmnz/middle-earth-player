// The phone's and the desktop app's official-picture session (docs/architecture.md, Official pictures on the phone and the desktop): the fan-made queue's machine (images/fan-made/run.ts) over the list of official
// pictures, wired to the platform's backend and the image store. `officialQueue` is made when this module loads (no file is read and no request made); `startOfficial` runs once at launch, reads the folder and,
// only when the player's stored answer is Download, fetches what the device lacks (after an update: the new and the changed pictures). Download, Pause and Remove keep the answer in step, so the app fetches
// by itself only while the last thing the player chose was a download.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { announce } from "../../../ui/announce";
import type { Failure } from "../fan-made/keep";
import { createFanMade, type FanMade } from "../fan-made/run";
import { publishCachedImage, withdrawCachedImage } from "../store";
import { officialDownloads } from "./available";
import { officialBackend } from "./backend";
import { OFFICIAL, queueFiles } from "./files";
import { OFFICIAL_FILES } from "./list";
import { answerOfficial, bindOfficialPrefs } from "./prefs";
import { DONE_LINE, failureLine } from "./words";

/** The rows as the queue reads them, made once: the Storage row and the sheet count over the same array. */
export const OFFICIAL_QUEUE_FILES = queueFiles(OFFICIAL_FILES);

// A launch's own run does not say again that the site lacks a picture of this version: the Storage row keeps the line, and the player heard it when they asked for the download.
let atLaunch = false;

function say(_group: string, failure: Failure | null): void {
  if (atLaunch && failure === "missing") return;
  announce(failure === null ? DONE_LINE : failureLine(failure));
}

/** The queue; null in a build that bundles every official picture. */
export const officialQueue: FanMade | null =
  officialDownloads() && officialBackend
    ? createFanMade({
        ended: say,
        files: OFFICIAL_QUEUE_FILES,
        backend: officialBackend,
        show: (file, uri) => publishCachedImage(file.key, { uri, width: file.width, height: file.height }),
        hide: withdrawCachedImage,
        passMissing: true,
      })
    : null;

let started = false;

/** Reads the stored answer and what is on the device, then goes on with the download when the answer is Download. Safe to call again. */
export function startOfficial<TRun>(user: BaseSQLiteDatabase<"sync", TRun>): void {
  const queue = officialQueue;
  if (!queue || started) return;
  started = true;
  const answer = bindOfficialPrefs(user);
  queue
    .scan()
    .then(() => {
      if (answer !== "download") return undefined;
      atLaunch = true;
      return queue.start(OFFICIAL);
    })
    .catch((error: unknown) => console.warn(`Card pictures were not read (${error instanceof Error ? error.message : "unknown error"})`));
}

/** Download and Resume: the answer becomes Download, and the run starts or goes on. */
export function downloadOfficial(): void {
  if (!officialQueue) return;
  answerOfficial("download");
  atLaunch = false;
  void officialQueue.start(OFFICIAL);
}

/** Pause: the run is set aside and the next launch fetches nothing by itself. */
export function pauseOfficial(): void {
  if (!officialQueue) return;
  answerOfficial("later");
  officialQueue.pause(OFFICIAL);
}

/** Remove: the files go and the next launch fetches nothing by itself. */
export function removeOfficial(): void {
  if (!officialQueue) return;
  answerOfficial("later");
  void officialQueue.remove(OFFICIAL);
}
