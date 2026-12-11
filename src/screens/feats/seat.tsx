// A feat's seat in a cell (docs/design-system-feats.md, Earned and not earned): earned, the picture on a round disc in the raised colour with a 2 pt ring and a soft glow in the accent and a check mark
// at the lower right; not earned, an empty dashed ring (muted on Dark, accentLine on Light, about 3:1 on the ground) round the picture in greys. A cell lives in a FlashList row, where nothing casts or is
// filtered (docs/design-system.md, Performance): the glow is a radial fill behind the disc (`featGlowSurface`), the grey is its own baked file (`FEAT_GREY_FILES`), and the check is drawn with views.
// Hidden from a reader: the cell's words say the state.
import { Image } from "expo-image";
import { View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { DECORATIVE_ALT } from "../../ui/decorative";
import { cachePolicyFor } from "../../ui/image-cache";
import { featGlowSurface, featSeatSurface } from "../../ui/surfaces";
import { useTheme } from "../../ui/theme";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { usePalette } from "../kit/palette-hook";
import { FEAT_FILES, FEAT_GREY_FILES } from "./files.generated";
import { paleSeat, readsBare } from "./picture";

/** The ring of either seat. */
const RING = 2;
/** How far the glow reaches past the ring. */
const GLOW = 18;
/** The share of the seat an earned picture fills, and a grey one. */
const EARNED_SHARE = 0.78;
const GREY_SHARE = 0.7;
/** How strong a grey picture is drawn: on Light it reads at 35%; on the dark themes' near-black grounds (Dark, Mordor) it needs more to show at all. */
export const GREY_OPACITY = { light: 0.35, dark: 0.58, mordor: 0.58 } as const;
/** The check badge at a 92 pt seat, never under 20, and the ring of ground round it. */
const CHECK_AT_92 = 24;
const CHECK_RING = 3;

/** The check: an L of two strokes turned a quarter back, in `color`. */
function CheckMark({ size, color }: { size: number; color: string }) {
  const stroke = Math.max(2, size * 0.11);
  return (
    <View
      style={{
        width: size * 0.46,
        height: size * 0.25,
        borderLeftWidth: stroke,
        borderBottomWidth: stroke,
        borderColor: color,
        transform: [{ translateY: -size * 0.05 }, { rotate: "-45deg" }],
      }}
    />
  );
}

/** The picture of a feat in its seat, `seat` points wide at Medium: lit and checked when `earned`, empty and grey when not. */
export function FeatSeat({ id, tier, seat, earned }: { id: string; tier: Tier; seat: number; earned: boolean }) {
  const s = useUiScale();
  const palette = usePalette();
  const t = useTableTokens();
  const theme = useTheme();
  const light = theme === "light";
  const box = Math.round(seat * s);
  const hidden = { importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true };
  if (!earned) {
    const source = FEAT_GREY_FILES[id];
    const drawn = Math.round(box * GREY_SHARE);
    return (
      <View {...hidden} style={{ width: box, height: box, borderRadius: box / 2, borderWidth: RING, borderStyle: "dashed", borderColor: light ? palette.accentLine : palette.muted, alignItems: "center", justifyContent: "center" }}>
        {source != null ? (
          <Image source={source} cachePolicy={cachePolicyFor(source)} contentFit="contain" recyclingKey={`grey-${id}`} accessible={false} accessibilityLabel={DECORATIVE_ALT} style={{ width: drawn, height: drawn, opacity: GREY_OPACITY[theme] }} />
        ) : null}
      </View>
    );
  }
  const source = FEAT_FILES[id];
  const drawn = Math.round(box * EARNED_SHARE);
  const reach = GLOW * s;
  const outer = box + 2 * reach;
  const edge = Math.round((box / outer) * 100);
  // On Light a pale picture (mithril) does not read on the raised disc, so it keeps its tier's seat fill (`readsBare`).
  const fill = light && !readsBare(tier, "ground") ? featSeatSurface(paleSeat(tier), t) : { backgroundColor: palette.raised };
  const check = Math.max(20, Math.round((CHECK_AT_92 * seat) / 92)) * s;
  const ring = CHECK_RING * s;
  return (
    <View {...hidden} style={{ width: box, height: box }}>
      <View
        style={{
          position: "absolute",
          left: -reach,
          top: -reach,
          width: outer,
          height: outer,
          ...featGlowSurface(edge, t),
        }}
      />
      <View style={{ width: box, height: box, borderRadius: box / 2, borderWidth: RING, borderColor: palette.accent, alignItems: "center", justifyContent: "center", ...fill }}>
        {source != null ? <Image source={source} cachePolicy={cachePolicyFor(source)} contentFit="contain" recyclingKey={id} accessible={false} accessibilityLabel={DECORATIVE_ALT} style={{ width: drawn, height: drawn }} /> : null}
      </View>
      <View
        style={{
          position: "absolute",
          right: -2 * s - ring,
          bottom: -2 * s - ring,
          width: check + 2 * ring,
          height: check + 2 * ring,
          borderRadius: check / 2 + ring,
          borderWidth: ring,
          borderColor: palette.night,
          backgroundColor: palette.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <CheckMark size={check} color={palette.onAccent} />
      </View>
    </View>
  );
}
