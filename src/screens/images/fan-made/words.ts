// The words of the fan-made downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device). Each failure ends in one line that says what happened and what the player can do.
import type { Failure } from "./keep";

export const FAN_MADE_TITLE = "Fan-made pictures";
export const OFFICIAL_NOTE = "Every official picture is in the app. Only fan-made pictures download, and only when you ask.";
export const NO_FAN_MADE_NOTE = "No fan-made picture is downloaded. A fan-made card shows as its text until you download its pictures.";

/** The line under a publisher's row after a download stopped. */
export const FAILURE_LINE: Record<Failure, string> = {
  offline: "No connection to the site. Nothing half-downloaded was kept. Try again when you are online.",
  missing: "The site does not have these pictures yet. Nothing was kept half-way. Try again later.",
  damaged: "A picture did not match its check, so it was not kept. Try again later.",
  "no-room": "There is not enough room on this device for these pictures. Remove some, or free space, and try again.",
  failed: "The download stopped. Nothing half-downloaded was kept. Try again.",
};

/** Said while a publisher's sets are all off in the Collection: the row has no Download and keeps its Remove. */
export const SET_OFF_LINE = "No fan-made set is on. Turn one on in the Collection to download these.";
