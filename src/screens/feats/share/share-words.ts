// The words and the small pure helpers of the share sheet (docs/design-system-feats.md, The share sheet). The card's own words are in src/campaign/feats/share/fields.ts.
import type { Look, ShareCard, SizeName } from "../../../campaign/feats/share/layout.ts";

import { TABLES, wordsNow, type Words } from "../../../ui/words";


/** The sheet's title by what is shared. */
export const shareTitle = (fields: ShareCard, w: Words = wordsNow()): string => ({ feat: w.ftShareTitleFeat, printed: w.ftShareTitlePrinted, game: w.ftShareTitleGame, family: w.ftShareTitleFamily })[fields.kind];
/** The words of the two choices, in the player's language; the options keep their English words (Post, Story, Light, Dark), which are the controls' keys and test ids. */
export const sizeWords = (w: Words = wordsNow()): Readonly<Record<SizeName, string>> => ({ post: w.ftSizePost, story: w.ftSizeStory });
export const lookWords = (w: Words = wordsNow()): Readonly<Record<Look, string>> => ({ light: w.ftLookLight, dark: w.ftLookDark });
export const SIZE_WORDS: Readonly<Record<SizeName, string>> = sizeWords(TABLES.en);
export const LOOK_WORDS: Readonly<Record<Look, string>> = lookWords(TABLES.en);
export const SIZE_OPTIONS: readonly string[] = Object.values(SIZE_WORDS);
export const LOOK_OPTIONS: readonly string[] = Object.values(LOOK_WORDS);
// The longest reason the preview's box shows.
const REASON_MAX = 160;
/** A failed draw's own message, cut to a line or two, for the small line under DRAW_FAILED. */
export function failureWords(error: unknown): string {
  const words = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const line = words.replace(/\s+/g, " ").trim();
  return line.length > REASON_MAX ? `${line.slice(0, REASON_MAX - 1)}…` : line;
}

/** What one tap of a hand-off did: the system share sheet took the picture, it went to the clipboard, a download started, the text was copied, or nothing worked (for the picture, or for the text). */
export type Outcome = "shared" | "copied" | "saved" | "text" | "failed" | "textFailed";

export const outcomeWords = (outcome: Outcome, w: Words = wordsNow()): string => {
  const words: Readonly<Record<Outcome, string>> = { shared: "", copied: w.ftOutCopied, saved: w.ftOutSaved, text: w.ftOutText, failed: w.ftOutFailed, textFailed: w.ftOutTextFailed };
  return words[outcome];
};

/** The size and look from the option the segmented control reports (the English word), and back. */
export const sizeOf = (word: string): SizeName => (word === SIZE_WORDS.story ? "story" : "post");
export const lookOf = (word: string): Look => (word === LOOK_WORDS.dark ? "dark" : "light");

/** What a card is of, in words: a feat's or an achievement's name, a game's scenario, a family's word and "feats". */
export function cardSubject(card: ShareCard, w: Words = TABLES.en): string {
  if (card.kind === "game") return card.game.scenario.name;
  if (card.kind === "family") return w.ftSubjectFamily({ label: card.label });
  return card.name;
}

/** The card in spoken words, after "the": "light post card of The Three Hunters". */
export const cardWords = (card: ShareCard, look: Look, size: SizeName, w: Words = wordsNow()): string => w.ftCardOf({ look: lookWords(w)[look].toLowerCase(), size: sizeWords(w)[size].toLowerCase(), subject: cardSubject(card, w) });

/** The words a picture's file name is made from: the subject, and for a game its result. */
const pictureWords = (card: ShareCard): string => (card.kind === "game" ? `${cardSubject(card)} ${card.outcome}` : cardSubject(card));

/** The picture's file name from the card's words and the choices: "the-three-hunters-dark-story.png". */
export function pictureName(fields: ShareCard, look: Look, size: SizeName): string {
  const slug = pictureWords(fields)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "card"}-${look}-${size}.png`;
}

/** What a draw is keyed on: everything the picture depends on. */
export const drawKey = (fields: ShareCard, look: Look, size: SizeName): string => `${look}|${size}|${JSON.stringify(fields)}`;

/** The preview's height as a share of the window's: the card above the choices, or at their left in a short window (a phone on its side), where the sheet has less height. */
export const PREVIEW_HEIGHT_SHARE = { tall: 0.34, short: 0.46 } as const;
