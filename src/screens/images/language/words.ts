// The words of the Italian picture downloads on the Storage page of the phone and the desktop app (docs/design-system.md, Pictures on this device): the section, its two rows and the lines a run leaves.
import type { Failure } from "../fan-made/keep";
import { NO_ROOM_LINE } from "../storage/words";

export const LANGUAGE_GROUP_TITLE = "Card pictures by language";
export const ENGLISH_ROW_NAME = "English";
/** The English row's state: its pictures come with the app, and it has no button. */
export const ENGLISH_STATE = "Included";
export const ITALIAN_ROW_NAME = "Italiano";
/** What the Remove question and the buttons call the Italian pictures. */
export const ITALIAN_NAME = "Italian";

/** Added to the row's Remove question: the cards go back to their English pictures. */
export const REMOVE_ALSO = "Those cards show their English pictures again.";

/** The line under the Italiano row after a download stopped: what happened and what the player can do. A card the server lacks keeps its English picture. */
const CAUSE_LINE: Record<Failure, string> = {
  offline: "Can't reach the server. Try again when you're online.",
  missing: "The server does not have some pictures yet, or has changed them. Those cards keep their English picture.",
  damaged: "A picture failed its check and wasn't kept. Try again later.",
  "no-room": NO_ROOM_LINE,
  failed: "The download stopped. Try again.",
};

export const failureLine = (failure: Failure): string => CAUSE_LINE[failure];

/** What a screen reader hears when a run ends with every picture here. */
export const DONE_LINE = "Italian card pictures downloaded and ready offline.";

/** What a screen reader hears once when a run ends with some pictures passed over: the rest are here. */
export const passedLine = (count: number): string => `Italian card pictures downloaded. ${count === 1 ? "One picture was" : `${count} pictures were`} not available, so ${count === 1 ? "its card keeps" : "those cards keep"} the English picture.`;

/** Under the section's heading: where the pictures come from, and that nothing downloads until the player taps Download. */
export const LANGUAGE_NOTE = "Italian pictures download from the community's own server only when you tap Download. A card the server lacks keeps its English picture.";
