// The faces an avatar draws with (docs/plans/avatar-table-view.md, The piece): the strip's numbers in two sizes, the badges' numbers and the name
// of a card with no picture, all Barlow Semi Condensed Bold, shared with the table's other faces (table-assets.native.ts). The system face
// stands in for the moment a file takes to load. Sizes are Medium's times the UI scale `s`, which the canvas root passes in.
import { matchFont, type SkFont } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { Platform } from "react-native";

import { useSharedFont } from "../table-assets.native.ts";
import { BADGE, STRIP } from "./avatar-geometry.ts";

const BARLOW_BOLD = require("../../../../assets/fonts/BarlowSemiCondensed-Bold.ttf") as number;

export type AvatarFonts = { strip: SkFont; stripSmall: SkFont; badge: SkFont; name: SkFont };

export function useAvatarFonts(s: number): AvatarFonts {
  const family = Platform.select({ ios: "Helvetica", default: "sans-serif" });
  const system = useMemo(() => matchFont({ fontFamily: family, fontSize: STRIP.full.number * s, fontWeight: "bold" }), [family, s]);
  const strip = useSharedFont(BARLOW_BOLD, STRIP.full.number * s);
  const stripSmall = useSharedFont(BARLOW_BOLD, STRIP.small.number * s);
  const badge = useSharedFont(BARLOW_BOLD, BADGE.number * s);
  const name = useSharedFont(BARLOW_BOLD, 8.5 * s);
  return useMemo(() => ({ strip: strip ?? system, stripSmall: stripSmall ?? system, badge: badge ?? system, name: name ?? system }), [strip, stripSmall, badge, name, system]);
}
