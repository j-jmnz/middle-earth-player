// A feat's picture (docs/design-system-feats.md, The picture and its seat). On Light it sits on a seat: a flat tile with the item radius that the picture fills to 88% and centres, chosen by the picture's tone. On
// Dark it has no seat but a bone edge baked into its file (assets/images/feats/edge, scripts/build/pack-feats.ts): the file's canvas is padded for the halo and shadow, so the image is drawn larger than the box
// and centred on it, and the badge keeps its size of 88% of the box. A feat not earned is its own coloured file drawn dimmed (`LOCKED_OPACITY`), since nothing in a FlashList row is filtered. Words name a feat, so the
// picture is hidden from a reader.
import { Image } from "expo-image";
import { View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { DECORATIVE_ALT } from "../../ui/decorative";
import { cachePolicyFor } from "../../ui/image-cache";
import { ITEM_RADIUS } from "../../ui/radius";
import { featSeatSurface } from "../../ui/surfaces";
import { useUiScale } from "../../ui/ui-scale";
import { useTheme } from "../../ui/theme";
import { useTableTokens } from "../../ui/use-table-tokens";
import { FEAT_EDGE_FILES, FEAT_FILES } from "./files.generated";

/** The tiers whose pictures are dark and take the pale seat; Kindred and Mithril are pale and take the dark one. */
export const paleSeat = (tier: Tier): boolean => tier !== "kindred" && tier !== "mithril";

/** Where a badge stands on Light: on a family's tile or straight on the ground (Latest, the enlarged badge). */
export type LightGround = "tile" | "ground";

// The tiers whose pictures fall under the share that reads (a quarter of their opaque pixels at 3:1) when drawn with no seat; measured in docs/design-system-feats.md, The picture and its seat. A tile's stack is drawn
// in full colour whatever its state, so a tile has one list; on the ground a feat not earned (the enlarged badge) has its own, longer one.
const SEATED_ON_TILE: readonly Tier[] = ["mithril"];
const SEATED_ON_GROUND: Readonly<Record<"earned" | "locked", readonly Tier[]>> = { earned: ["mithril"], locked: ["gold", "slayer", "kindred", "progression", "multiplayer", "mithril"] };

/** Whether a picture of this tier reads on Light with no seat. `locked` (a feat not earned, drawn dimmed) counts on the ground only: a tile's badges are never dimmed. */
export const readsBare = (tier: Tier, ground: LightGround, locked = false): boolean => !(ground === "tile" ? SEATED_ON_TILE : SEATED_ON_GROUND[locked ? "locked" : "earned"]).includes(tier);

/** The share of the seat the picture fills. */
export const PICTURE_SHARE = 0.88;
/** How strong the picture of a feat not earned is drawn, in its own colours. */
export const LOCKED_OPACITY = 0.6;

/** The width of an edge file over the picture's own (a 384 px picture on a 512 px canvas, scripts/build/pack-feats.ts, `edgePad`). */
export const EDGE_CANVAS = 512 / 384;

/**
 * The picture of feat `id`, `size` points wide at Medium (the box), the badge inside it at 88%. On Dark it has the bone edge and no seat; `seated` keeps the seat on both themes (a seal on parchment, whose seat is the
 * dark tile as before). `locked` draws the same file dimmed. `bare` draws no seat on Light, for a badge on a ground it reads on (`readsBare`) or inside a seat of its own; `radius` is the seat's corner in points at
 * Medium (the item radius, scaled with the size when the picture is drawn large).
 */
export function FeatPicture({ id, tier, size, locked = false, seated = false, bare = false, radius, testID }: { id: string; tier: Tier; size: number; locked?: boolean; seated?: boolean; bare?: boolean; radius?: number; testID?: string }) {
  const s = useUiScale();
  const t = useTableTokens();
  const edged = useTheme() !== "light" && !seated;
  const box = Math.round(size * s);
  const inner = Math.round(box * PICTURE_SHARE);
  const drawn = edged ? Math.round(inner * EDGE_CANVAS) : inner;
  const files = edged ? FEAT_EDGE_FILES : FEAT_FILES;
  const source = files[id];
  const seat = edged || (bare && !seated) ? null : featSeatSurface(paleSeat(tier), t);
  return (
    <View testID={testID} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: box, height: box, borderRadius: (radius ?? ITEM_RADIUS) * s, alignItems: "center", justifyContent: "center", ...seat }}>
      {source != null ? (
        <Image
          source={source}
          cachePolicy={cachePolicyFor(source)}
          contentFit="contain"
          recyclingKey={`${edged ? "edge-" : ""}${id}`}
          accessible={false}
          accessibilityLabel={DECORATIVE_ALT}
          style={{ width: drawn, height: drawn, flexShrink: 0, opacity: locked ? LOCKED_OPACITY : 1 }}
        />
      ) : null}
    </View>
  );
}
