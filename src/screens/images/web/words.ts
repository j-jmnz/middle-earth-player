// The words of the web app's picture screens (docs/design-system.md, Pictures on this device). Short and plain; the three modes are the three answers to the first-launch question.
import type { Mode } from "./state";
import { sizeWords } from "./plan";

export const ASK_TITLE = "Pictures for offline play";
export const ASK_SENTENCE = "Card pictures stay on this device, so the app works with no network. How should they come? You can change this in Settings, Saves.";

export const MODE_LABEL: Record<Mode, string> = {
  play: "Download as I play",
  everything: "Download everything now",
  ask: "Only download when I ask",
};

export function modeNote(mode: Mode, bytes: number | null): string {
  if (mode === "play") return "The default. The pictures of a scenario come when you open its briefing.";
  if (mode === "everything") return `Every picture, the booklets and the music${bytes ? `: ${sizeWords(bytes)}` : ""}. Uses a lot of data.`;
  return "Uses less data. A card with no picture on this device is drawn as text.";
}

export const NO_ROOM_LINE = "There is not enough room on this device for these pictures. Remove some, or free space, and try again.";
export const REMOVE_ASK = "This removes the pictures from this device. Your saves and decks stay. You can download them again.";
/** Added to the Remove question while Download everything is on: the Remove turns it off (controller: `removeGroup`, `removeEverything`). */
export const REMOVE_STOPS_EVERYTHING = "This also stops Download everything.";
