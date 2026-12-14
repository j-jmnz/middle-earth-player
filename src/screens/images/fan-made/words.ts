// The words of the fan-made downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device). Each failure ends in one line that says what happened and what the player can do.
import { NO_ROOM_LINE } from "../storage/words";
import type { Failure } from "./keep";

export const FAN_MADE_TITLE = "Fan-made pictures";
/** Always under the page's top: the official pictures need nothing, and the one request the app makes for the rest. */
export const OFFICIAL_NOTE = "Official pictures come with the app. Fan-made ones download from ringsplayer.app only when you tap Download.";

/** The line under a publisher's row after a download stopped: what happened and what the player can do. */
const CAUSE_LINE: Record<Failure, string> = {
  offline: "Can't reach the site. Try again when you're online.",
  missing: "The site does not have these pictures yet. Try again later.",
  damaged: "A picture failed its check and wasn't kept. Try again later.",
  "no-room": NO_ROOM_LINE,
  failed: "The download stopped. Try again.",
};

/** The one phrase a partial download adds: some pictures of the row are on the device. */
export const PARTIAL_LINE = "The pictures that finished are kept.";

/** The failure line of a row; `partial` is true when some of the row's pictures are on the device. */
export const failureLine = (failure: Failure, partial: boolean): string => (partial ? `${CAUSE_LINE[failure]} ${PARTIAL_LINE}` : CAUSE_LINE[failure]);

/** What a screen reader hears when a run ends: the failure line, or this. */
export const DONE_LINE = "Fan-made pictures downloaded and ready offline.";

/** Said under the note until the launch scan has read the folder, when no count is true yet. */
export const READING_LINE = "Checking what's on this device.";

/** The pointer on the Collection's Fan-made side while a set is on and none of its pictures is on the device. */
export const downloadPointerLabel = (size: string): string => `Download pictures (${size})`;


/** The name of a publisher's pictures row inside its source's fold on the Scenarios tab. */
export const PICTURES_ROW_NAME = "Card pictures";

/**
 * The line under that row while some of its pictures are not on the device and no download runs: what the player sees until they tap Download, and that the Collection needs no change (a
 * download never waits on a set that is on). Null once every picture is here, and while a download runs.
 */
export function picturesMissingLine(held: number, total: number, running: boolean): string | null {
  if (total === 0 || held >= total || running) return null;
  const what = held === 0 ? "These pictures are not on this device, so the cards show as text." : "Some of these pictures are not on this device, so those cards show as text.";
  return `${what} Tap Download to get them. No set needs to be on in the Collection.`;
}
