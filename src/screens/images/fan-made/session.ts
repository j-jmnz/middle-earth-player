// The phone's and the desktop app's fan-made session (docs/architecture.md, Fan-made pictures on the phone and the desktop): the one queue, wired to the platform's backend, the Collection and the image store.
// `fanMadeQueue` is made when this module loads (no file is read and no request made); `startFanMade` runs once at launch and only reads the folder. A module value like the web app's picture session (images/web/session.ts).
import { announce } from "../../../ui/announce";
import { collectionStore } from "../../collection/store";
import { publishCachedImage, withdrawCachedImage } from "../store";
import { fanMadeDownloads } from "./available";
import { fanBackend } from "./backend";
import type { Failure } from "./keep";
import { FAN_MADE_FILES } from "./list";
import { countOf } from "./plan";
import { createFanMade, type FanMade } from "./run";
import { DONE_LINE, failureLine } from "./words";

// A run that ended by itself is said aloud: its failure line, or that its pictures are ready offline.
function say(publisher: string, failure: Failure | null): void {
  if (failure === null) {
    announce(DONE_LINE);
    return;
  }
  const held = fanMadeQueue ? countOf(FAN_MADE_FILES, publisher, fanMadeQueue.store.getState().held).held : 0;
  announce(failureLine(failure, held > 0));
}

/** The queue; null in a build that downloads no fan-made picture. */
export const fanMadeQueue: FanMade | null =
  fanMadeDownloads() && fanBackend
    ? createFanMade({
        ended: say,
        files: FAN_MADE_FILES,
        backend: fanBackend,
        publishersOn: () => collectionStore.getState().publishersOn,
        show: (file, uri) => publishCachedImage(file.key, { uri, width: file.width, height: file.height }),
        hide: withdrawCachedImage,
      })
    : null;

let started = false;

/** Reads what is on the device and follows the Collection, so a publisher whose last set goes off stops downloading. Makes no request. Safe to call again. */
export function startFanMade(): void {
  if (!fanMadeQueue || started) return;
  started = true;
  collectionStore.subscribe((now, before) => {
    if (now.publishersOn !== before.publishersOn) fanMadeQueue.follow();
  });
  fanMadeQueue.scan().catch((error: unknown) => console.warn(`Fan-made pictures were not read (${error instanceof Error ? error.message : "unknown error"})`));
}
