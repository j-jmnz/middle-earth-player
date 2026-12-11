// The words and the small pure helpers of the share sheet (docs/design-system-feats.md, The share sheet). The card's own words are in src/campaign/feats/share/fields.ts.
import type { Look, ShareCard, SizeName } from "../../../campaign/feats/share/layout.ts";

export const SHARE_LABEL = "Share";
/** The accessibility label of the Share button of a game that just ended (its visible word is Share). */
export const GAME_SHARE_LABEL = "Share this game";
/** The accessibility label of the Share button on a family's page. */
export const FAMILY_SHARE_LABEL = (word: string): string => `Share the ${word} family`;
export const SHARE_TITLE = { feat: "Share this feat", printed: "Share this achievement", game: "Share this game", family: "Share this family" } as const;
export const SIZE_WORDS: Readonly<Record<SizeName, string>> = { post: "Post", story: "Story" };
export const LOOK_WORDS: Readonly<Record<Look, string>> = { light: "Light", dark: "Dark" };
export const SIZE_OPTIONS: readonly string[] = Object.values(SIZE_WORDS);
export const LOOK_OPTIONS: readonly string[] = Object.values(LOOK_WORDS);
export const SIZE_HEAD = "Size";
export const LOOK_HEAD = "Look";
export const ROWS_LABEL = "Show the game";
export const ROWS_DETAIL = "The scenario, the heroes and the game";
export const SHARE_PICTURE = "Share picture";
export const COPY_TEXT = "Copy text";
export const DONE = "Done";
export const DRAWING = "Drawing the card";
export const DRAW_FAILED = "The card could not be drawn. Copy text still works. Close this and try again.";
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

export const OUTCOME_WORDS: Readonly<Record<Outcome, string>> = {
  shared: "",
  copied: "Picture copied.",
  saved: "Picture sent to your downloads.",
  text: "Text copied.",
  failed: "The picture could not be copied or saved.",
  textFailed: "The text could not be copied.",
};

/** The size and look as the words the segmented controls show, and back. */
export const sizeOf = (word: string): SizeName => (word === SIZE_WORDS.story ? "story" : "post");
export const lookOf = (word: string): Look => (word === LOOK_WORDS.dark ? "dark" : "light");

/** The title of the sheet by what is shared. */
export const shareTitle = (fields: ShareCard): string => SHARE_TITLE[fields.kind];

/** What a card is of, in words: a feat's or an achievement's name, a game's scenario, a family's word and "feats". */
export function cardSubject(card: ShareCard): string {
  if (card.kind === "game") return card.game.scenario.name;
  if (card.kind === "family") return `${card.label} feats`;
  return card.name;
}

/** The card in spoken words, after "the": "light post card of The Three Hunters". */
export const cardWords = (card: ShareCard, look: Look, size: SizeName): string => `${LOOK_WORDS[look].toLowerCase()} ${SIZE_WORDS[size].toLowerCase()} card of ${cardSubject(card)}`;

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
