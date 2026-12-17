// The words of the official downloads on the phone and the desktop app (docs/design-system.md, Pictures on this device): the first-launch sheet, the Storage row and the lines a run leaves.
import type { Failure } from "../fan-made/keep";
import { sizeWords } from "../storage/plan";
import { wordsNow, type Words } from "../../../ui/words";

// Under this, a download is too small to send the player to Wi-Fi for.
const WIFI_FROM = 50 * 1024 * 1024;
const askSize = (bytes: number, w: Words): string => {
  const size = sizeWords(bytes, w);
  return bytes < WIFI_FROM ? (size === w.sizeUnder ? w.sizeUnderInline : size) : w.officialAskSizeWifi({ size });
};
/** The sheet's one paragraph; `bytes` is what the device still lacks. A render passes the table it reads (`w`). */
export const askSentence = (bytes: number, w: Words = wordsNow()): string => w.officialAskSentence({ size: askSize(bytes, w) });

// After Download now the sheet stays and shows the run, so a download that stops at once (no connection, no room) is seen.
/** The run's line: the share of the bytes on the device (said as stopped after a failure the player can try again), or that all of them are. */
export function runLine(heldBytes: number, totalBytes: number, done: boolean, stopped = false, w: Words = wordsNow()): string {
  if (done) return w.officialRunDone;
  const percent = totalBytes > 0 ? Math.floor((heldBytes / totalBytes) * 100) : 0;
  return stopped ? w.officialRunStopped({ percent }) : w.officialRunDownloading({ percent });
}

/** The line under the row after a download stopped: what happened and what the player can do. A render passes the table it reads (`w`). */
export function failureLine(failure: Failure, w: Words = wordsNow()): string {
  if (failure === "offline") return w.failureOfflineSite;
  if (failure === "missing") return w.failureMissingOfficial;
  if (failure === "damaged") return w.failureDamaged;
  return failure === "no-room" ? w.noRoomLine : w.failureFailed;
}

/** What a screen reader hears when a run ends with every picture here. */
export const doneLine = (w: Words = wordsNow()): string => w.spokenDoneOfficial;
