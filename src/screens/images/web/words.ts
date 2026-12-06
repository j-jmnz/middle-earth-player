// The words of the web app's picture screens (docs/design-system.md, Pictures on this device). Short and plain; the three modes are the three answers to the first-launch question.
import type { Mode } from "./state";
import { sizeWords } from "./plan";

export const ASK_TITLE = "Pictures for offline play";
export const ASK_SENTENCE = "Card pictures stay on this device, so the app works with no network. How should they come? You can change this in Settings, Storage.";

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

export const NO_ROOM_LINE = "There is not enough room on this device for these pictures. Remove some, or free space, and try again.";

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

/** What a Remove takes away, as its question and its buttons name it. */
export type Removed = { kind: "campaign"; name: string } | { kind: "decks" | "music" | "booklets" | "all" };

// The thing removed, and the noun the last sentence downloads again.
function removedWords(what: Removed): [thing: string, again: string] {
  if (what.kind === "campaign") return [`the pictures of ${what.name}`, "the pictures"];
  if (what.kind === "decks") return ["the pictures of your deck cards", "the pictures"];
  if (what.kind === "music") return ["the music", "the music"];
  if (what.kind === "booklets") return ["the rules booklets", "the booklets"];
  return ["all downloads", "them"];
}

/** What a screen reader hears for a row's main button: the button's word alone does not say what it downloads. */
export function actionLabel(label: "Download" | "Pause" | "Resume", what: Removed): string {
  const [thing] = removedWords(what);
  return label === "Download" ? `Download ${thing}` : `${label} the download of ${thing}`;
}

/** Added to the Remove question while Download everything is on: the Remove turns it off (controller: `removeGroups`, `removeEverything`). */
export const REMOVE_STOPS_EVERYTHING = "This also stops Download everything.";

/** What a Remove frees: the bytes of the files it deletes, and whether the device holds files of the group at all (then a Remove that frees nothing leaves them for the downloads that share them). */
export type Freed = { bytes: number; held: boolean };

// Where the removed files come back from. A deck has no Download of its own: its pictures come when the deck is saved again or its cards are shown (controller.ts: requestDeck,
// requestFromScreens), unless the mode is Only when I ask, where a card without a picture shows as text.
function againWords(what: Removed, again: string): string {
  if (what.kind === "decks") return "The pictures download again when you open or save a deck, unless you chose Only when I ask.";
  return `You can download ${again} again.`;
}

/**
 * The Remove question: what goes, the space it frees, what stays, and how it comes back. A Remove that deletes no file says why and what it still does: the group is no longer kept, so its
 * download stops. `stops` adds that the Remove turns Download everything off.
 */
export function removeAsk(what: Removed, freed: Freed, stops: boolean): string {
  const [thing, again] = removedWords(what);
  const stay = what.kind === "all" ? "Your games, decks and settings stay." : "Your games and decks stay.";
  let said: string;
  if (freed.bytes > 0) said = `Remove ${thing}? This frees ${freedWords(freed.bytes)}. ${stay} ${againWords(what, again)}`;
  else if (freed.held) said = `Remove ${thing}? Other downloads use these files, so they stay and no space is freed. Remove only stops this download. ${stay}`;
  else said = `Remove ${thing}? None of these files is on this device, so no space is freed. Remove only stops this download. ${stay}`;
  return stops ? `${said} ${REMOVE_STOPS_EVERYTHING}` : said;
}

// A size inside a sentence: "under 1 MB", not the label's "Under 1 MB".
function freedWords(bytes: number): string {
  const words = sizeWords(bytes);
  return words.startsWith("Under") ? `under${words.slice(5)}` : words;
}

/** What a screen reader hears for the question's two buttons. */
export function removeLabels(what: Removed): { confirm: string; keep: string } {
  const [thing] = removedWords(what);
  return { confirm: `Remove ${thing} from this device`, keep: `Keep ${thing}` };
}
