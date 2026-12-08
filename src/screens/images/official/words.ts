// The words of the official downloads on the phone and the desktop app (docs/design-system.md, Pictures on this device): the first-launch sheet, the Storage row and the lines a run leaves.
import type { Failure } from "../fan-made/keep";
import { sizeWords } from "../storage/plan";
import { NO_ROOM_LINE } from "../storage/words";

export const OFFICIAL_TITLE = "Card pictures";
export const OFFICIAL_ROW_NAME = "Official pictures";

/** Under the Storage page's top in a build that downloads its official pictures: where they come from, and that an update keeps them. */
export const DOWNLOADS_NOTE = "Card pictures download from ringsplayer.app and stay on this device through every update. A card with no picture here shows as text.";

export const ASK_TITLE = "Card pictures";
/** The sheet's one paragraph; `bytes` is what the device still lacks. */
export const askSentence = (bytes: number): string =>
  `The card pictures are not in the app, so an update stays small. They download from ringsplayer.app (${sizeWords(bytes)}, so Wi-Fi is best) and stay on this device. After an update, only new or changed pictures download. Until a picture is here, its card shows as text.`;
export const ASK_DOWNLOAD = "Download now";
export const ASK_LATER = "Later";
export const ASK_LATER_NOTE = "You can start it in Settings, Storage.";

/** The line under the row after a download stopped: what happened and what the player can do. */
const CAUSE_LINE: Record<Failure, string> = {
  offline: "No connection to the site. Try again when you are online.",
  missing: "The site no longer has some pictures of this version, so their cards show as text. Update the app to get them.",
  damaged: "A picture did not match its check, so it was not kept. Try again later.",
  "no-room": NO_ROOM_LINE,
  failed: "The download stopped. Try again.",
};

export const failureLine = (failure: Failure): string => CAUSE_LINE[failure];

/** What a screen reader hears when a run ends with every picture here. */
export const DONE_LINE = "Card pictures downloaded. They are ready offline.";
