// The words of the fan-made downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device). Each failure ends in one line that says what happened and what the player can do.
import { NO_ROOM_LINE } from "../storage/words";
import type { Failure } from "./keep";

export const FAN_MADE_TITLE = "Fan-made pictures";
/** Always under the page's top: the official pictures need nothing, and the one request the app makes for the rest. */
export const OFFICIAL_NOTE = "Every official picture is in the app. Fan-made pictures download from ringsplayer.app, only when you tap Download.";

/** The line under a publisher's row after a download stopped: what happened and what the player can do. */
const CAUSE_LINE: Record<Failure, string> = {
  offline: "No connection to the site. Try again when you are online.",
  missing: "The site does not have these pictures yet. Try again later.",
  damaged: "A picture did not match its check, so it was not kept. Try again later.",
  "no-room": NO_ROOM_LINE,
  failed: "The download stopped. Try again.",
};

/** The one phrase a partial download adds: some pictures of the row are on the device. */
export const PARTIAL_LINE = "Pictures that finished stay; the rest did not download.";

/** The failure line of a row; `partial` is true when some of the row's pictures are on the device. */
export const failureLine = (failure: Failure, partial: boolean): string => (partial ? `${CAUSE_LINE[failure]} ${PARTIAL_LINE}` : CAUSE_LINE[failure]);

/** What a screen reader hears when a run ends: the failure line, or this. */
export const DONE_LINE = "Fan-made pictures downloaded. They are ready offline.";

/** Said under the note until the launch scan has read the folder, when no count is true yet. */
export const READING_LINE = "Reading what is on this device.";

/** The pointer on the Collection's Fan-made side while a set is on and none of its pictures is on the device. */
export const downloadPointerLabel = (size: string): string => `Download pictures (${size})`;

/** Said while a publisher's sets are all off in the Collection: the row has no Download and keeps its Remove. */
export const SET_OFF_LINE = "No fan-made set is on. Turn one on in the Collection to download these.";
