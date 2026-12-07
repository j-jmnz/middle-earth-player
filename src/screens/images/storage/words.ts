// The words the Storage pages of every platform share (docs/design-system.md, Pictures on this device): a group's name and size line, what a Remove asks and what its buttons say. The web app's own words are web/words.ts.
import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../../catalog/publishers";
import { sizeWords } from "./plan";

/** The names of fan-made publishers by id; an id no publisher declares is left out. */
export const publisherNames = (ids: readonly string[]): string[] => ids.flatMap((id) => (isPublisherId(id) ? [FAN_MADE_PUBLISHERS[id].name] : []));

export const NO_ROOM_LINE = "There is not enough room on this device for these pictures. Remove some, or free space, and try again.";

export const GROUP_NAME = { official: "Official", "fan-made": "Fan-made" } as const;
/** A group's button, named for the group so it is not mistaken for Remove all downloads (removeLabels says the rest to a screen reader). */
export const GROUP_REMOVE = { official: "Remove official", "fan-made": "Remove fan-made" } as const;

/** A group's heading says what it holds on this device. */
export const groupSizeLine = (bytes: number): string => (bytes === 0 ? "None downloaded" : `${sizeWords(bytes)} on this device`);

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
