// The words the Storage pages of every platform share (docs/design-system.md, Pictures on this device): a group's name and size line, what a Remove asks and what its buttons say. The sentences are in the
// words table (src/ui/words/messages/en/settings-storage.po, in the language of the Language setting); a function here takes the table `w` it speaks from: a render passes the one it reads with `useWords()`, and code
// that runs at an event leaves it out and speaks the table of the moment. The web app's own words are web/words.ts.
import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../../catalog/publishers";
import { wordsNow, type Words } from "../../../ui/words";
import type { LanguageCode } from "../language/files";
import { LANGUAGE_WORDS } from "../language/words";
import { sizeWords } from "./plan";

/** The names of fan-made publishers by id; an id no publisher declares is left out. */
export const publisherNames = (ids: readonly string[]): string[] => ids.flatMap((id) => (isPublisherId(id) ? [FAN_MADE_PUBLISHERS[id].name] : []));

/** The two groups' names, and a group's button, named for the group so it is not mistaken for Remove all downloads (removeLabels says the rest to a screen reader). */
export const groupName = (w: Words, id: "official" | "fan-made"): string => (id === "official" ? w.groupOfficial : w.groupFanMade);
export const groupRemove = (w: Words, id: "official" | "fan-made"): string => (id === "official" ? w.groupRemoveOfficial : w.groupRemoveFanMade);

/** The words of a row's main button: its action is named in English in the row's logic (rows.ts, mainAction), and shown in the language of `w`. */
export const actionWords = (w: Words): Record<"Download" | "Pause" | "Resume", string> => ({ Download: w.actionDownload, Pause: w.actionPause, Resume: w.actionResume });

/** A group's heading says what it holds on this device. */
export const groupSizeLine = (bytes: number, w: Words = wordsNow()): string => (bytes === 0 ? w.groupNone : w.groupSize({ size: sizeWords(bytes, w) }));

/** What a Remove takes away, as its question and its buttons name it. */
export type Removed = { kind: "campaign"; name: string } | { kind: "group"; name: "official" | "fan-made" | LanguageCode } | { kind: "decks" | "music" | "booklets" | "all" };

// The thing removed, and the noun the last sentence downloads again.
function removedWords(what: Removed, w: Words): [thing: string, again: string] {
  if (what.kind === "campaign") return [w.removeThingCampaign({ name: what.name }), w.againPictures];
  if (what.kind === "group") return [what.name === "official" ? w.removeThingOfficial : what.name === "fan-made" ? w.removeThingFanMade : LANGUAGE_WORDS[what.name].thing(w), w.againPictures];
  if (what.kind === "decks") return [w.removeThingDecks, w.againPictures];
  if (what.kind === "music") return [w.removeThingMusic, w.againMusic];
  if (what.kind === "booklets") return [w.removeThingBooklets, w.againBooklets];
  return [w.removeThingAll, w.againAll];
}

/** What a screen reader hears for a row's main button: the button's word alone does not say what it downloads. */
export function actionLabel(label: "Download" | "Pause" | "Resume", what: Removed, w: Words = wordsNow()): string {
  const [thing] = removedWords(what, w);
  return label === "Download" ? w.a11yDownloadThing({ thing }) : label === "Pause" ? w.a11yPauseThing({ thing }) : w.a11yResumeThing({ thing });
}

/** What a Remove frees: the bytes of the files it deletes, and whether the device holds files of the group at all (then a Remove that frees nothing leaves them for the downloads that share them). */
export type Freed = { bytes: number; held: boolean };

// Where the removed files come back from. A deck has no Download of its own: its pictures come when the deck is saved again or its cards are shown (controller.ts: requestDeck,
// requestFromScreens), unless the mode is Only when I ask, where a card without a picture shows as text.
function againWords(what: Removed, again: string, w: Words): string {
  if (what.kind === "decks") return w.removeAgainDecks;
  return w.removeAgainDownload({ again });
}

/**
 * The Remove question: what goes, the space it frees, what stays, and how it comes back. A Remove that deletes no file says why and what it still does: the group is no longer kept, so its
 * download stops. `stops` adds that the Remove turns Download everything off.
 */
export function removeAsk(what: Removed, freed: Freed, stops: boolean, w: Words = wordsNow()): string {
  const [thing, again] = removedWords(what, w);
  const stay = what.kind === "all" ? w.removeStayAll : w.removeStayGames;
  let said: string;
  if (freed.bytes > 0) said = w.removeQuestionFreed({ thing, size: freedWords(freed.bytes, w), stay, again: againWords(what, again, w) });
  else if (freed.held) said = w.removeQuestionShared({ thing, stay });
  else said = w.removeQuestionNone({ thing, stay });
  return stops ? `${said} ${w.removeStopsEverything}` : said;
}

// A size inside a sentence: "under 1 MB", not the label's "Under 1 MB".
function freedWords(bytes: number, w: Words): string {
  const words = sizeWords(bytes, w);
  return words === w.sizeUnder ? w.sizeUnderInline : words;
}

/** What a screen reader hears for the question's two buttons. */
export function removeLabels(what: Removed, w: Words = wordsNow()): { confirm: string; keep: string } {
  const [thing] = removedWords(what, w);
  return { confirm: w.a11yRemoveThing({ thing }), keep: w.a11yKeepThing({ thing }) };
}
