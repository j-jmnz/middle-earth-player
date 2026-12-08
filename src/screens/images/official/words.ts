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
  `The card pictures are not in the app, so an update stays small. They download from ringsplayer.app (${askSize(bytes)}) and stay on this device. After an update, only new or changed pictures download. Until a picture is here, its card shows as text.`;
// Under this, a download is too small to send the player to Wi-Fi for.
const WIFI_FROM = 50 * 1024 * 1024;
const askSize = (bytes: number): string => (bytes < WIFI_FROM ? sizeWords(bytes).replace(/^U/, "u") : `${sizeWords(bytes)}, so Wi-Fi is best`);
export const ASK_DOWNLOAD = "Download now";
export const ASK_LATER = "Later";
export const ASK_LATER_NOTE = "You can start it in Settings, Storage.";
/** The scrim's label: it closes the sheet with no answer stored. */
export const ASK_CLOSE = "Close. The app asks again at the next launch.";

// After Download now the sheet stays and shows the run, so a download that stops at once (no connection, no room) is seen.
/** The run's line: the share of the bytes on the device (said as stopped after a failure the player can try again), or that all of them are. */
export function runLine(heldBytes: number, totalBytes: number, done: boolean, stopped = false): string {
  if (done) return "Card pictures downloaded.";
  const percent = totalBytes > 0 ? Math.floor((heldBytes / totalBytes) * 100) : 0;
  return stopped ? `Download stopped at ${percent}%` : `Downloading ${percent}%`;
}
export const RUN_NOTE = "The download goes on while you play. Progress is in Settings, Storage.";
export const RUN_CONTINUE = "Continue";
export const RUN_RETRY = "Try again";
export const RUN_CLOSE = "Close";

/** Added to the row's Remove question: Remove also ends the downloads the app makes by itself. */
export const REMOVE_ALSO = "The download stops. The app downloads no pictures by itself until you tap Download.";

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
