// The faces the table canvas draws with (docs/design-system.md, Type): names and small words in Barlow Semi Condensed, numbers in
// Marcellus SC (Barlow semibold under the Title font setting's Plain), both embedded; the system face stands in for the moment a font file takes to load. The combat spotlight's faces
// (`useSpotFonts`) are loaded once by its layer, not once for each attack it plays; they are null while the file loads. Every file and size is loaded
// once for the app and shared by the canvas, its token layer and the spotlight's layer (table-assets.native.ts).
// Every size is Medium's times the UI scale (ui-scale.ts, user request, 2026-10-28), which the canvas root passes in.
import { matchFont, type SkFont } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { Platform } from "react-native";

import type { Fonts } from "./pieces.native.tsx";
import { BAND_NUMBER } from "./band/stat-band.ts";
import { TEXT_FLOOR } from "../../ui/ui-scale.ts";
import { SPOT } from "../spotlight/shape.ts";
import { useSharedFont } from "./table-assets.native.ts";

export const MARCELLUS = require("../../../assets/fonts/MarcellusSC-Regular.ttf") as number;
const BARLOW = require("../../../assets/fonts/BarlowSemiCondensed-SemiBold.ttf") as number;
const BARLOW_BOLD = require("../../../assets/fonts/BarlowSemiCondensed-Bold.ttf") as number;

/**
 * The spotlight's faces: the attack value and the matchup line's numbers (Marcellus SC 30), the damage count in the target's corner and
 * the gauge's counts (Marcellus SC 19), the "+n" (Marcellus SC 14), the result (Marcellus SC 40), the matchup line's word (Barlow
 * semibold 22) and the note (Barlow Bold 15).
 */
export type SpotFonts = { pill: SkFont | null; count: SkFont | null; word: SkFont | null; result: SkFont | null; matchup: SkFont | null; note: SkFont | null };

/** The title file: Marcellus SC, or Barlow semibold under the Title font setting's Plain (display-prefs.ts). */
export const titleFile = (plain: boolean): number => (plain ? BARLOW : MARCELLUS);

/** The spotlight's faces at a UI scale; each is null while its file loads. `plain` draws the numbers and the result word in Barlow semibold. */
export function useSpotFonts(scale = 1, plain = false): SpotFonts {
  const title = titleFile(plain);
  const pill = useSharedFont(title, SPOT.attackSize * scale);
  const count = useSharedFont(title, 19 * scale);
  const word = useSharedFont(title, 14 * scale);
  const result = useSharedFont(title, SPOT.resultSize * scale);
  const matchup = useSharedFont(BARLOW, SPOT.matchupWord * scale);
  const note = useSharedFont(BARLOW_BOLD, SPOT.noteSize * scale);
  return useMemo(() => ({ pill, count, word, result, matchup, note }), [pill, count, word, result, matchup, note]);
}

// A size on the canvas, never under the text floor (docs/design-system.md, Type).
const size = (medium: number, scale: number): number => Math.max(TEXT_FLOOR, medium * scale);

export function useTableFonts(scale = 1, plain = false): Fonts {
  const family = Platform.select({ ios: "Helvetica", default: "sans-serif" });
  const systemNames = useMemo(() => matchFont({ fontFamily: family, fontSize: size(11, scale) }), [family, scale]);
  const systemSmall = useMemo(() => matchFont({ fontFamily: family, fontSize: size(10, scale), fontWeight: "bold" }), [family, scale]);
  const systemBadge = useMemo(() => matchFont({ fontFamily: family, fontSize: size(11, scale), fontWeight: "bold" }), [family, scale]);
  const systemLabel = useMemo(() => matchFont({ fontFamily: family, fontSize: 14 * scale }), [family, scale]);
  const names = useSharedFont(BARLOW, size(12, scale));
  const label = useSharedFont(BARLOW, 15 * scale);
  const small = useSharedFont(BARLOW_BOLD, size(11, scale));
  const badge = useSharedFont(BARLOW_BOLD, size(12, scale));
  const marcellus = useSharedFont(titleFile(plain), size(12, scale));
  const stat = useSharedFont(BARLOW_BOLD, Math.max(BAND_NUMBER, BAND_NUMBER * scale));
  return { names: names ?? systemNames, numbers: marcellus ?? systemNames, small: small ?? systemSmall, badge: badge ?? systemBadge, label: label ?? systemLabel, stat: stat ?? systemBadge };
}
