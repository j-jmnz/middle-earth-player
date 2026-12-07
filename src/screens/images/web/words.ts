// The words of the web app's picture screens (docs/design-system.md, Pictures on this device). Short and plain; the three modes are the three answers to the first-launch question.
import { namesWords } from "../../data/fan-made";
import { sizeWords } from "../storage/plan";
import type { Mode, Which } from "./state";
import { groupOffered } from "./which";

export const ASK_TITLE = "Pictures for offline play";
export const ASK_SENTENCE = "Card pictures stay on this device, so the app works with no network. You can change this in Settings, Storage.";
/** The line just above Download as I play. */
export const ASK_QUESTION = "How should they come?";

/** The three answers as the first-launch sheet's buttons say them. */
export const MODE_LABEL: Record<Mode, string> = {
  play: "Download as I play",
  everything: "Download everything now",
  ask: "Only download when I ask",
};

/** The same three as Storage's What to download says them: the row is the pictures', the music's and the booklets'. */
export const MODE_TITLE = "What to download";
export const MODE_LINE = "Files are stored on this device, so you can play offline.";
export const MODE_SHORT: Record<Mode, string> = {
  play: "As I play",
  everything: "Everything now",
  ask: "Only when I ask",
};

export function modeNote(mode: Mode, bytes: number | null): string {
  if (mode === "play") return "Recommended. A scenario's pictures download when you open it.";
  if (mode === "everything") return `All pictures, booklets and music${bytes ? `: ${sizeWords(bytes)}` : ""}. Uses a lot of data.`;
  return "Uses the least data. A card without a picture shows as text.";
}

// --- Which pictures (the first-launch sheet and Settings, Storage): official, both, or fan-made ---
export const WHICH_TITLE = "Which pictures";
/** The three answers, the same on the sheet and under Storage's Which pictures. */
export const WHICH_SHORT: Record<Which, string> = { official: "Official", both: "Both", "fan-made": "Fan-made" };

/** The note under the three answers, which changes with the pick (the sheet and Storage say it alike). `names` are the publishers the build lists pictures of and `bytes` what their pictures weigh (0 while the sizes are not loaded). */
export function whichNote(which: Which, names: readonly string[], bytes: number): string {
  if (which === "official") return "Official campaigns, cycles and player cards. No fan-made pictures.";
  if (which === "both") return `Official pictures and those of ${namesWords(names)}${bytes > 0 ? `: ${sizeWords(bytes)} more` : ""}.`;
  return "Fan-made pictures. Of the official cards, only those a fan-made scenario or your deck uses.";
}

/** Why a campaign row has no Download, said in its size line; null while it has one (which.ts, `groupOffered`). A publisher with no set on in the Collection is the last case. */
export function noDownloadLine(origin: string | null, which: Which, on: ReadonlySet<string>): string | null {
  if (groupOffered(origin, which, on)) return null;
  if (origin === null) return "Only the cards a fan-made scenario or your deck uses.";
  if (which === "official") return "Not in Official. Change Which pictures to get these.";
  return NO_SET_REASON;
}

/** The reason a fan-made row has no Download while none of its publisher's sets is on: it ends in the Collection's button. */
export const NO_SET_REASON = "No fan-made set is on. Turn one on in the Collection to download these.";

/** Whether the row's only reason for no Download is that no set of its publisher is on in the Collection (its row then offers Open Collection). */
export function needsSetOn(origin: string | null, which: Which, on: ReadonlySet<string>): boolean {
  return origin !== null && which !== "official" && !on.has(origin);
}

// --- Storage (settings/web/storage-page.tsx) ---
export const NOT_HERE_LINE = "Your games and decks are not here. Nothing on this page removes them. To back them up, go to Saves.";
export const DECKS_NAME = "Deck cards";
export const DECKS_NOTE = "Pictures of the cards in your decks";
export const MUSIC_NAME = "Music";
export const BOOKLETS_NAME = "Rules booklets";
export const REMOVE_ALL = "Remove all downloads";
export function removeAllLine(bytes: number): string {
  return bytes === 0 ? "Nothing is downloaded on this device." : `Frees ${sizeWords(bytes)}. Your games, decks and settings stay.`;
}

