// A feat's picture on its seat (docs/design-system-feats.md, The picture and its seat): a flat tile with the item radius that the picture fills to 88% and centres. The seat is chosen by the picture's tone
// and is the same on both themes; a feat not earned is the baked grey file at 85% (assets/images/feats/locked, scripts/build/pack-feats.ts), since nothing in a FlashList row is filtered. Words name a
// feat, so the picture is hidden from a reader.
import { Image } from "expo-image";
import { View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { DECORATIVE_ALT } from "../../ui/decorative";
import { cachePolicyFor } from "../../ui/image-cache";
import { ITEM_RADIUS } from "../../ui/radius";
import { featSeatSurface } from "../../ui/surfaces";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { FEAT_FILES, FEAT_LOCKED_FILES } from "./files.generated";

/** The tiers whose pictures are dark and take the pale seat; Kindred and Mithril are pale and take the dark one. */
export const paleSeat = (tier: Tier): boolean => tier !== "kindred" && tier !== "mithril";

/** The share of the seat the picture fills. */
export const PICTURE_SHARE = 0.88;
/** How strong the grey picture of a feat not earned is drawn. */
export const LOCKED_OPACITY = 0.85;

/** The picture of feat `id` on its seat, `size` points wide at Medium (the seat), the picture inside it at 88%. `locked` draws the grey file. */
export function FeatPicture({ id, tier, size, locked = false, testID }: { id: string; tier: Tier; size: number; locked?: boolean; testID?: string }) {
  const s = useUiScale();
  const t = useTableTokens();
  const box = Math.round(size * s);
  const inner = Math.round(box * PICTURE_SHARE);
  const source = (locked ? FEAT_LOCKED_FILES : FEAT_FILES)[id];
  return (
    <View testID={testID} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: box, height: box, borderRadius: ITEM_RADIUS * s, alignItems: "center", justifyContent: "center", ...featSeatSurface(paleSeat(tier), t) }}>
      {source != null ? (
        <Image
          source={source}
          cachePolicy={cachePolicyFor(source)}
          contentFit="contain"
          recyclingKey={`${locked ? "locked-" : ""}${id}`}
          accessible={false}
          accessibilityLabel={DECORATIVE_ALT}
          style={{ width: inner, height: inner, opacity: locked ? LOCKED_OPACITY : 1 }}
        />
      ) : null}
    </View>
  );
}
