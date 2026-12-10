// The words and the small pure helpers of the share sheet (docs/design-system-feats.md, The share sheet). The card's own words are in src/campaign/feats/share/fields.ts.
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";

export const SHARE_LABEL = "Share";
export const SHARE_TITLE = { feat: "Share this feat", printed: "Share this achievement" } as const;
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
export const shareTitle = (fields: ShareFields): string => SHARE_TITLE[fields.kind];

/** The picture's file name from the feat's name and the choices: "the-three-hunters-dark-story.png". */
export function pictureName(fields: ShareFields, look: Look, size: SizeName): string {
  const slug = fields.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "feat"}-${look}-${size}.png`;
}

/** What a draw is keyed on: everything the picture depends on. */
export const drawKey = (fields: ShareFields, look: Look, size: SizeName): string => `${look}|${size}|${JSON.stringify(fields)}`;

/** The preview's height as a share of the window's: the card above the choices, or at their left in a short window (a phone on its side), where the sheet has less height. */
export const PREVIEW_HEIGHT_SHARE = { tall: 0.34, short: 0.46 } as const;
