// The faces an avatar draws with (docs/design-system-table.md, Avatars): the strip's numbers in two sizes, the badges' numbers and the name
// of a card with no picture, all Barlow Semi Condensed Bold, shared with the table's other faces (table-assets.native.ts). The system face
// stands in for the moment a file takes to load. Sizes are Medium's times the UI scale `s`, which the canvas root passes in, and never under the text floor.
import { matchFont, type SkFont } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { Platform } from "react-native";

import { textSize } from "../../../ui/ui-scale.ts";
import { useSharedFont } from "../table-assets.native.ts";
import { BADGE, STRIP } from "./avatar-geometry.ts";

const BARLOW_BOLD = require("../../../../assets/fonts/BarlowSemiCondensed-Bold.ttf") as number;

/** A placeholder name's line height, and its baseline under a line's middle, as shares of the type size. */
export const NAME_LINE = 1.18;
export const NAME_FOOT = 0.35;

export type AvatarFonts = { strip: SkFont; stripSmall: SkFont; badge: SkFont; name: SkFont };

export function useAvatarFonts(s: number): AvatarFonts {
  const family = Platform.select({ ios: "Helvetica", default: "sans-serif" });
  const system = useMemo(() => matchFont({ fontFamily: family, fontSize: textSize(s, STRIP.full.number), fontWeight: "bold" }), [family, s]);
  const strip = useSharedFont(BARLOW_BOLD, textSize(s, STRIP.full.number));
  const stripSmall = useSharedFont(BARLOW_BOLD, textSize(s, STRIP.small.number));
  const badge = useSharedFont(BARLOW_BOLD, textSize(s, BADGE.number));
  const name = useSharedFont(BARLOW_BOLD, textSize(s, 8.5));
  return useMemo(() => ({ strip: strip ?? system, stripSmall: stripSmall ?? system, badge: badge ?? system, name: name ?? system }), [strip, stripSmall, badge, name, system]);
}
