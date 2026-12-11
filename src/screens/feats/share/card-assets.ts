// The files the share card's drawing reads: the two typefaces' files and the four grounds (a look in a size). Required here, so Node tests, which cannot require a
// font or a picture, import the pure parts of the drawing without this file. Badges come from the feats' own files (screens/feats/files.generated.ts).
import type { FontRole, Look, SizeName } from "../../../campaign/feats/share/layout.ts";

/** The font file of each role the layout names (docs/design-system.md, Type: Marcellus SC for the display, Barlow Semi Condensed for the rest). */
export const FONT_FILES: Readonly<Record<FontRole, number>> = {
  display: require("../../../../assets/fonts/MarcellusSC-Regular.ttf") as number,
  body: require("../../../../assets/fonts/BarlowSemiCondensed-Regular.ttf") as number,
  bodySemi: require("../../../../assets/fonts/BarlowSemiCondensed-SemiBold.ttf") as number,
  bodyBold: require("../../../../assets/fonts/BarlowSemiCondensed-Bold.ttf") as number,
};

/** The ground picture of each look and size, 1080 px wide. */
export const GROUND_FILES: Readonly<Record<`${Look}-${SizeName}`, number>> = {
  "light-post": require("../../../../assets/images/share/light-post.jpg") as number,
  "light-story": require("../../../../assets/images/share/light-story.jpg") as number,
  "dark-post": require("../../../../assets/images/share/dark-post.jpg") as number,
  "dark-story": require("../../../../assets/images/share/dark-story.jpg") as number,
};
