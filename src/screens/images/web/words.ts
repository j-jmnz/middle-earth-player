// The words of the web app's picture screens (docs/design-system.md, Pictures on this device). Short and plain; the three modes are the three answers to the first-launch question.
import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../../catalog/publishers";
import { sizeWords } from "./plan";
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

/** The names of fan-made publishers by id; an id no publisher declares is left out. */
export const publisherNames = (ids: readonly string[]): string[] => ids.flatMap((id) => (isPublisherId(id) ? [FAN_MADE_PUBLISHERS[id].name] : []));

/** A list of names as a sentence reads it: "A", "A and B", "A, B and C". */
export function namesWords(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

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

export const NO_ROOM_LINE = "There is not enough room on this device for these pictures. Remove some, or free space, and try again.";

// --- Storage (settings/web/storage-page.tsx) ---
export const NOT_HERE_LINE = "Your games and decks are not here. Nothing on this page removes them. To back them up, go to Saves.";
export const DECKS_NAME = "Deck cards";
export const DECKS_NOTE = "Pictures of the cards in your decks";
export const MUSIC_NAME = "Music";
export const BOOKLETS_NAME = "Rules booklets";
export const REMOVE_ALL = "Remove all downloads";
export const GROUP_NAME = { official: "Official", "fan-made": "Fan-made" } as const;
/** A group's button, named for the group so it is not mistaken for Remove all downloads (removeLabels says the rest to a screen reader). */
export const GROUP_REMOVE = { official: "Remove official", "fan-made": "Remove fan-made" } as const;

/** A group's heading says what it holds on this device. */
export const groupSizeLine = (bytes: number): string => (bytes === 0 ? "None downloaded" : `${sizeWords(bytes)} on this device`);

export function removeAllLine(bytes: number): string {
  return bytes === 0 ? "Nothing is downloaded on this device." : `Frees ${sizeWords(bytes)}. Your games, decks and settings stay.`;
}

/** What a Remove takes away, as its question and its buttons name it. */
export type Removed = { kind: "campaign"; name: string } | { kind: "group"; name: "official" | "fan-made" } | { kind: "decks" | "music" | "booklets" | "all" };

// The thing removed, and the noun the last sentence downloads again.
function removedWords(what: Removed): [thing: string, again: string] {
  if (what.kind === "campaign") return [`the pictures of ${what.name}`, "the pictures"];
  if (what.kind === "group") return [`the ${what.name} pictures`, "the pictures"];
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
