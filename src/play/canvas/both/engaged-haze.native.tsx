// The red haze over an engagement area, toward its left, where the enemies stand: what tells the area apart on a table with no zone boxes (`t.haze`: Mordor's picture carries the light, so it has none).
import { RadialGradient, Rect as SkRect, vec } from "@shopify/react-native-skia";

import type { Rect } from "../../layout/layout.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";

// `across`: the ground the haze is painted on when the area is a part of it (a half of the table that shows both players), so it fades out toward the dial and has no edge there.
export function EngagedHaze({ zone, across, t, s }: { zone: Rect; across?: Rect; t: TableTokens; s: number }) {
  if (t.haze !== "red") return null;
  const at = vec(zone.x + zone.w * 0.18, zone.y + zone.h / 2);
  return (
    <SkRect x={across?.x ?? zone.x - 12 * s} y={zone.y - 10 * s} width={across?.w ?? zone.w + 24 * s} height={zone.h + 20 * s}>
      <RadialGradient
        c={at}
        r={Math.max(zone.w * 0.5, 1)}
        origin={at}
        transform={[{ scaleY: Math.min(1, (zone.h * 0.6) / Math.max(zone.w * 0.5, 1)) }]}
        colors={[withAlphaHex(t.threat, t.depth === "light" ? 0.18 : 0.3), withAlphaHex(t.threat, 0)]}
      />
    </SkRect>
  );
}
