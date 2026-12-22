// The stat band at the foot of a card on a small phone's table (docs/design-system-table.md, Small phones): each stat's icon and its number now, on the strip's ground
// and upright. A changed number takes the good or the danger colour, and the stat a committed character gives the quest is lit. stat-band.ts says where each stands.
import { Group, RoundedRect, Rect as SkRect, Text } from "@shopify/react-native-skia";

import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { Rect } from "../../layout/layout.ts";
import { cardCorner } from "../../../ui/card-corner.ts";
import type { IconName } from "../../../ui/icon-map.ts";
import type { TableTokens } from "../../../ui/tokens.ts";
import { groundOf, statInk } from "../avatars/avatar-marks.native.tsx";
import { BadgeIcon, type Fonts, type TokenImages } from "../pieces.native.tsx";
import { bandPlan } from "./stat-band.ts";

const ICON: Readonly<Record<AvatarStats["stats"][number]["stat"], IconName>> = { willpower: "willpower", attack: "attack", defense: "defense", threat: "threat", questPoints: "questPoints" };

/** `rect` is the part of the card above the band (shownBounds), and `height` the band's; the numbers stand in its first `width` points, which the next card of a squeezed row leaves uncovered. */
export function StatBand({ rect, height, width, stats, fonts, images, t, s }: { rect: Rect; height: number; width: number; stats: AvatarStats; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  const font = fonts.stat;
  const texts = stats.stats.map((one) => String(one.current));
  const plan = bandPlan(texts.map((text) => font.getTextWidth(text)), Math.min(width, rect.w), s);
  const top = rect.y + rect.h;
  const mid = top + height / 2;
  const radius = cardCorner(rect.w, rect.h + height);
  return (
    <Group clip={{ rect: { x: rect.x, y: rect.y, width: rect.w, height: rect.h + height }, rx: radius, ry: radius }}>
      <SkRect x={rect.x} y={top} width={rect.w} height={height} color={groundOf(t)} />
      {stats.stats.map((one, index) => {
        const cell = plan.cells[index];
        if (!cell) return null;
        const lit = stats.committed && one.stat === stats.commitStat;
        const ink = statInk(one, lit, t);
        return (
          <Group key={one.stat}>
            {lit ? <RoundedRect x={rect.x + cell.icon - 1} y={top + 1} width={cell.width + 2} height={height - 2} r={3 * s} color={t.accent} /> : null}
            {plan.iconSize > 0 ? <BadgeIcon name={ICON[one.stat]} x={rect.x + cell.icon} y={mid - plan.iconSize / 2} size={plan.iconSize} color={lit ? t.onAccent : t.muted} images={images} /> : null}
            <Text x={rect.x + cell.text} y={mid + font.getSize() * 0.35} text={texts[index] ?? ""} font={font} color={ink} />
          </Group>
        );
      })}
    </Group>
  );
}
