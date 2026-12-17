// The words of the fan-made downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device). Each failure ends in one line that says what happened and what the player can do.
import { wordsNow, type Words } from "../../../ui/words";
import type { Failure } from "./keep";

/** The line under a publisher's row after a download stopped: what happened and what the player can do. */
function causeLine(failure: Failure, w: Words): string {
  if (failure === "offline") return w.failureOfflineSite;
  if (failure === "missing") return w.failureMissingFanMade;
  if (failure === "damaged") return w.failureDamaged;
  return failure === "no-room" ? w.noRoomLine : w.failureFailed;
}

/** The failure line of a row; `partial` is true when some of the row's pictures are on the device. A render passes the table it reads (`w`). */
export const failureLine = (failure: Failure, partial: boolean, w: Words = wordsNow()): string => (partial ? `${causeLine(failure, w)} ${w.failurePartial}` : causeLine(failure, w));

/** What a screen reader hears when a run ends: the failure line, or this. */
export const doneLine = (w: Words = wordsNow()): string => w.spokenDoneFanMade;

/** The pointer on the Collection's Fan-made side while a set is on and none of its pictures is on the device. */
export const downloadPointerLabel = (size: string, w: Words = wordsNow()): string => w.coDownloadPictures({ size });

/**
 * The line under a publisher's pictures row while some of its pictures are not on the device and no download runs: what the player sees until they tap Download, and that the Collection needs no change (a
 * download never waits on a set that is on). Null once every picture is here, and while a download runs. A render passes the table it reads (`w`).
 */
export function picturesMissingLine(held: number, total: number, running: boolean, w: Words = wordsNow()): string | null {
  if (total === 0 || held >= total || running) return null;
  return w.storagePicturesMissing({ none: held === 0 });
}
